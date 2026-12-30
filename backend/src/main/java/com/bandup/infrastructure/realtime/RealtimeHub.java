package com.bandup.infrastructure.realtime;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.security.SessionAuthenticator;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;

import jakarta.annotation.PostConstruct;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/**
 * Everybody who is connected, what they listen to and who is present. Frames sent within a
 * transaction leave after its commit, so nobody loads the state from before.
 *
 * <p>All of it lives in this process. During a release two backends run, but only one serves: the
 * old one sends everybody over when it stops. Before two serve at once, publishing has to go
 * through Redis (ADR-014).
 */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RealtimeHub {
    /** Close codes the client knows. After the first two it does not connect again by itself. */
    static final CloseStatus SIGNED_OUT = new CloseStatus(4401, "session ended");

    static final CloseStatus REPLACED = new CloseStatus(4409, "opened elsewhere");
    static final CloseStatus TOO_FAST = new CloseStatus(4429, "too many frames");
    static final CloseStatus SILENT = new CloseStatus(4408, "no answer");

    private static final RateLimit FRAMES = new RateLimit("socket-frame", 120, 100_000);

    /** Where somebody walks. It has a limit of its own, and one too many is only dropped. */
    private static final String MOVE = "move";

    private static final int TOPICS = 5;
    private static final Duration SWEEP = Duration.ofSeconds(1);

    RealtimeProperties properties;
    RealtimeScheduler scheduler;
    SessionAuthenticator authenticator;
    RateLimiter limiter;
    ObjectMapper mapper;
    ObjectProvider<RealtimeChannel> channels;

    Map<String, RealtimeConnection> connections = new ConcurrentHashMap<>();

    /** By topic, then by person: null while a socket listens, otherwise when they count as gone. */
    Map<String, Map<UUID, Instant>> presence = new HashMap<>();

    @PostConstruct
    void start() {
        scheduler.every(properties.beat(), this::beat);
        scheduler.every(SWEEP, this::sweep);
    }

    /** Everybody connects again within two seconds, to the backend that serves by then. */
    @EventListener(ContextClosedEvent.class)
    void sendAway() {
        connections.values().forEach(connection -> connection.close(CloseStatus.SERVICE_RESTARTED));
    }

    /** To everybody who listens to the topic. */
    public void publish(String topic, Object frame) {
        publish(topic, frame, userId -> true);
    }

    public void publish(String topic, Object frame, Predicate<UUID> to) {
        afterCommit(() -> {
            var text = text(frame);
            for (var connection : connections.values())
                if (connection.topics().contains(topic) && to.test(connection.userId()))
                    connection.send(text);
        });
    }

    /** To every socket of one person, whatever they listen to. */
    public void tell(UUID userId, Object frame) {
        afterCommit(() -> {
            var text = text(frame);
            of(userId).forEach(connection -> connection.send(text));
        });
    }

    /** Takes somebody off a topic at once, and tells them why. */
    public void remove(String topic, UUID userId, String reason) {
        afterCommit(() -> {
            var text = text(Map.of("type", "removed", "topic", topic, "reason", reason));
            of(userId)
                    .forEach(connection -> {
                        if (connection.topics().remove(topic)) connection.send(text);
                    });
            forget(topic, userId);
        });
    }

    /** Closes every socket of a person whose session ended. */
    public void disconnect(UUID userId) {
        afterCommit(() -> {
            of(userId).forEach(connection -> close(connection, SIGNED_OUT));
            Set<String> topics;
            synchronized (presence) {
                topics =
                        presence.entrySet().stream()
                                .filter(entry -> entry.getValue().containsKey(userId))
                                .map(Map.Entry::getKey)
                                .collect(Collectors.toSet());
            }
            topics.forEach(topic -> forget(topic, userId));
        });
    }

    /** Closes the sockets one session opened, on every tab of that browser. */
    public void disconnect(UUID userId, String cookie) {
        for (var connection : of(userId))
            if (connection.cookie().equals(cookie)) {
                var topics = List.copyOf(connection.topics());
                close(connection, SIGNED_OUT);
                for (String topic : topics)
                    if (of(userId).stream().noneMatch(other -> other.topics().contains(topic)))
                        forget(topic, userId);
            }
    }

    /** Who is there now, once per person whatever number of tabs. */
    public Set<UUID> present(String topic) {
        synchronized (presence) {
            return Set.copyOf(presence.getOrDefault(topic, Map.of()).keySet());
        }
    }

    /** Who is present, by the ids of all busy topics of a channel. */
    public Map<UUID, Set<UUID>> presentIn(String channel) {
        synchronized (presence) {
            return presence.entrySet().stream()
                    .filter(entry -> entry.getKey().startsWith(channel + ":"))
                    .collect(
                            Collectors.toMap(
                                    entry -> Topic.parse(entry.getKey()).id(),
                                    entry -> Set.copyOf(entry.getValue().keySet())));
        }
    }

    public int connections() {
        return connections.size();
    }

    void open(WebSocketSession session, UUID userId, String cookie) {
        var connection = new RealtimeConnection(session, userId, cookie);
        connections.put(session.getId(), connection);
        // Each tab counts, and one that lost its network lingers until it is found silent.
        of(userId).stream()
                .sorted(Comparator.comparing(RealtimeConnection::openedAt).reversed())
                .skip(properties.sockets())
                .forEach(oldest -> close(oldest, REPLACED));
        connection.send(text(Map.of("type", "beat", "now", Instant.now().toString())));
    }

    void closed(WebSocketSession session) {
        var connection = connections.remove(session.getId());
        if (connection != null) List.copyOf(connection.topics()).forEach(t -> leave(connection, t));
    }

    void received(WebSocketSession session, String text) {
        var connection = connections.get(session.getId());
        if (connection == null) return;
        connection.heard();
        JsonNode frame;
        try {
            frame = mapper.readTree(text);
        } catch (JacksonException e) {
            close(connection, CloseStatus.NOT_ACCEPTABLE);
            return;
        }
        String type = frame.path("type").asString("");
        boolean move = type.equals(MOVE);
        if (move && !connection.mayMove()) return;
        try {
            if (!move) limiter.check(FRAMES, connection.userId());
        } catch (ApiException e) {
            close(connection, TOO_FAST);
            return;
        }
        if (type.equals("beat")) {
            alive(connection, frame.path("active").asBoolean(false));
            return;
        }
        String topic = frame.path("topic").asString("");
        var parsed = Topic.parse(topic);
        var channel = parsed == null ? null : channel(parsed.name());
        if (channel == null) return;
        switch (type) {
            case "join" -> join(connection, topic, channel, parsed.id());
            case "leave" -> {
                if (!connection.topics().contains(topic)) return;
                leave(connection, topic);
                // Left on purpose, so nobody waits for them to come back.
                if (of(connection.userId()).stream().noneMatch(c -> c.topics().contains(topic)))
                    forget(topic, connection.userId());
            }
            default -> {
                if (connection.topics().contains(topic))
                    channel.received(connection.userId(), parsed.id(), type, frame);
            }
        }
    }

    private void join(
            RealtimeConnection connection, String topic, RealtimeChannel channel, UUID id) {
        if (connection.topics().size() >= TOPICS && !connection.topics().contains(topic)
                || !channel.mayJoin(connection.userId(), id)) {
            connection.send(text(Map.of("type", "refused", "topic", topic)));
            return;
        }
        boolean arrived;
        synchronized (presence) {
            connection.topics().add(topic);
            var people = presence.computeIfAbsent(topic, key -> new HashMap<>());
            arrived = !people.containsKey(connection.userId());
            people.put(connection.userId(), null);
        }
        // They may have been removed while the first question was being answered.
        if (!channel.mayJoin(connection.userId(), id)) {
            remove(topic, connection.userId(), "REFUSED");
            return;
        }
        connection.send(text(Map.of("type", "joined", "topic", topic)));
        if (arrived) announce(channel, connection.userId(), id, true);
    }

    /** One socket stops listening. The person stays present for a while: it may be the network. */
    private void leave(RealtimeConnection connection, String topic) {
        synchronized (presence) {
            connection.topics().remove(topic);
            if (of(connection.userId()).stream().anyMatch(c -> c.topics().contains(topic))) return;
            var people = presence.get(topic);
            if (people != null && people.containsKey(connection.userId()))
                people.put(connection.userId(), Instant.now().plus(properties.grace()));
        }
    }

    private void forget(String topic, UUID userId) {
        boolean gone;
        synchronized (presence) {
            var people = presence.get(topic);
            gone = people != null && people.containsKey(userId);
            if (gone) {
                people.remove(userId);
                if (people.isEmpty()) presence.remove(topic);
            }
        }
        var parsed = Topic.parse(topic);
        var channel = channel(parsed.name());
        if (gone && channel != null) announce(channel, userId, parsed.id(), false);
    }

    /** On a thread of its own: the caller may still be inside a transaction that has committed. */
    private static void announce(RealtimeChannel channel, UUID userId, UUID id, boolean present) {
        Thread.startVirtualThread(() -> {
            try {
                channel.present(userId, id, present);
            } catch (RuntimeException e) {
                log.warn("Presence was not noted: {}", e.toString());
            }
        });
    }

    private void alive(RealtimeConnection connection, boolean active) {
        for (var channel : channels) {
            var ids =
                    connection.topics().stream()
                            .map(Topic::parse)
                            .filter(topic -> topic.name().equals(channel.name()))
                            .map(Topic::id)
                            .collect(Collectors.toSet());
            channel.alive(connection.userId(), ids, active);
        }
    }

    private void beat() {
        var text = text(Map.of("type", "beat", "now", Instant.now().toString()));
        connections.values().forEach(connection -> connection.send(text));
    }

    private void sweep() {
        var now = Instant.now();
        for (var connection : connections.values()) {
            if (connection.heardAt().plus(properties.silence()).isBefore(now))
                close(connection, SILENT);
            else if (connection.checkedAt().plus(properties.recheck()).isBefore(now)) {
                connection.checked();
                Thread.startVirtualThread(() -> recheck(connection));
            }
        }
        var gone = new HashMap<String, Set<UUID>>();
        synchronized (presence) {
            presence.forEach((topic, people) ->
                    people.forEach((userId, until) -> {
                        if (until != null && until.isBefore(now))
                            gone.computeIfAbsent(topic, key -> new HashSet<>()).add(userId);
                    }));
        }
        gone.forEach((topic, people) -> people.forEach(userId -> forget(topic, userId)));
    }

    /** The session and every right to listen, asked again. */
    private void recheck(RealtimeConnection connection) {
        var session = authenticator.authenticate(connection.cookie());
        // An auth service that does not answer says nothing about this person.
        if (session.error() == CommonError.AUTH_UNAVAILABLE) return;
        if (session.error() != null || !session.user().id().equals(connection.userId())) {
            close(connection, SIGNED_OUT);
            return;
        }
        for (String topic : connection.topics()) {
            var parsed = Topic.parse(topic);
            if (!channel(parsed.name()).mayJoin(connection.userId(), parsed.id()))
                remove(topic, connection.userId(), "REFUSED");
        }
    }

    private void close(RealtimeConnection connection, CloseStatus status) {
        // Out of the list first: nothing more reaches them, however long closing takes.
        closed(connection.session());
        connection.close(status);
    }

    private List<RealtimeConnection> of(UUID userId) {
        return connections.values().stream()
                .filter(connection -> connection.userId().equals(userId))
                .toList();
    }

    private RealtimeChannel channel(String name) {
        return channels.stream()
                .filter(channel -> channel.name().equals(name))
                .findFirst()
                .orElse(null);
    }

    private TextMessage text(Object frame) {
        return new TextMessage(mapper.writeValueAsString(frame));
    }

    private static void afterCommit(Runnable send) {
        if (!TransactionSynchronizationManager.isActualTransactionActive()) {
            send.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        send.run();
                    }
                });
    }

    private record Topic(String name, UUID id) {
        static Topic parse(String topic) {
            int colon = topic.indexOf(':');
            if (colon < 1) return null;
            try {
                return new Topic(
                        topic.substring(0, colon), UUID.fromString(topic.substring(colon + 1)));
            } catch (IllegalArgumentException e) {
                return null;
            }
        }
    }
}
