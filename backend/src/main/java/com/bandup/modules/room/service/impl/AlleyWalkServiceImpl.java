package com.bandup.modules.room.service.impl;

import com.bandup.infrastructure.realtime.RealtimeHub;
import com.bandup.modules.community.api.CommunityApi;
import com.bandup.modules.room.dto.request.WalkRequest;
import com.bandup.modules.room.dto.response.GestureResponse;
import com.bandup.modules.room.dto.response.WalkerResponse;
import com.bandup.modules.room.enumType.AlleyGesture;
import com.bandup.modules.room.policy.AlleyPolicy;
import com.bandup.modules.room.policy.AlleyWalkPolicy;
import com.bandup.modules.room.policy.AlleyWalkPolicy.Spot;
import com.bandup.modules.room.service.AlleyWalkService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Predicate;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AlleyWalkServiceImpl implements AlleyWalkService {
    RealtimeHub hub;
    CommunityApi community;
    AlleyPolicy policy;

    Map<UUID, Alley> alleys = new ConcurrentHashMap<>();

    /** Its fields are only touched while holding it. */
    private static final class Alley {
        final Map<UUID, Spot> spots = new HashMap<>();
        final Set<UUID> moved = new HashSet<>();

        /** When somebody showed a gesture last. */
        final Map<UUID, Instant> waved = new HashMap<>();

        /** By who listens, whom a block keeps from them. */
        final Map<UUID, Set<UUID>> unseen = new HashMap<>();
    }

    @Override
    public void move(UUID userId, UUID roomId, WalkRequest to) {
        var alley = alleys.computeIfAbsent(roomId, id -> new Alley());
        synchronized (alley) {
            var step = AlleyWalkPolicy.step(alley.spots.get(userId), to, Instant.now());
            if (step == null) return;
            alley.spots.put(userId, step);
            alley.moved.add(userId);
        }
    }

    @Override
    public void sit(UUID userId, UUID roomId) {
        var alley = alleys.computeIfAbsent(roomId, id -> new Alley());
        synchronized (alley) {
            var others = new HashMap<>(alley.spots);
            var mine = others.remove(userId);
            alley.spots.put(userId, AlleyWalkPolicy.sit(mine, others.values(), Instant.now()));
            alley.moved.add(userId);
        }
    }

    @Override
    public void look(UUID userId, UUID roomId) {
        var blocked = Set.copyOf(community.blocked(userId));
        var alley = alleys.computeIfAbsent(roomId, id -> new Alley());
        synchronized (alley) {
            alley.unseen.put(userId, blocked);
            send(roomId, alley, alley.spots.keySet(), userId::equals, blocked);
        }
    }

    @Override
    public void leave(UUID userId, UUID roomId) {
        var alley = alleys.get(roomId);
        if (alley == null) return;
        synchronized (alley) {
            alley.unseen.remove(userId);
            alley.waved.remove(userId);
            if (alley.spots.remove(userId) != null) alley.moved.add(userId);
        }
    }

    @Override
    public void separate(UUID userId, UUID otherId) {
        alleys.forEach((roomId, alley) -> {
            synchronized (alley) {
                hide(roomId, alley, userId, otherId);
                hide(roomId, alley, otherId, userId);
            }
        });
    }

    private void hide(UUID roomId, Alley alley, UUID viewer, UUID gone) {
        if (alley.unseen.computeIfPresent(viewer, (id, unseen) -> with(unseen, gone)) == null)
            return;
        hub.publish(
                topic(roomId), frame(roomId, List.of(WalkerResponse.gone(gone))), viewer::equals);
    }

    private static Set<UUID> with(Set<UUID> ids, UUID id) {
        var all = new HashSet<>(ids);
        all.add(id);
        return Set.copyOf(all);
    }

    @Override
    public Double apart(UUID roomId, UUID userId, UUID otherId) {
        var alley = alleys.get(roomId);
        if (alley == null) return null;
        synchronized (alley) {
            var one = alley.spots.get(userId);
            var other = alley.spots.get(otherId);
            return one == null || other == null
                    ? null
                    : (Double) AlleyWalkPolicy.apart(one.at(), other.at());
        }
    }

    @Override
    public void gesture(UUID userId, UUID roomId, AlleyGesture gesture) {
        var alley = alleys.get(roomId);
        if (alley == null) return;
        synchronized (alley) {
            var now = Instant.now();
            var last = alley.waved.get(userId);
            if (last != null && now.isBefore(last.plus(policy.gesture()))) return;
            alley.waved.put(userId, now);
            hub.publish(
                    topic(roomId),
                    Map.of(
                            "type",
                            "gesture",
                            "topic",
                            topic(roomId),
                            "data",
                            new GestureResponse(userId, gesture)),
                    viewer ->
                            alley.unseen.containsKey(viewer)
                                    && !alley.unseen.get(viewer).contains(userId));
        }
    }

    @Override
    public void tick() {
        alleys.forEach((roomId, alley) -> {
            synchronized (alley) {
                if (!alley.moved.isEmpty()) tell(roomId, alley);
                alley.moved.clear();
                if (alley.spots.isEmpty() && alley.unseen.isEmpty()) alleys.remove(roomId);
            }
        });
    }

    /** One frame for everybody, but for those a block keeps from somebody in it. */
    private void tell(UUID roomId, Alley alley) {
        var apart = new HashMap<UUID, Set<UUID>>();
        alley.unseen.forEach((viewer, unseen) -> {
            if (!Collections.disjoint(unseen, alley.moved)) apart.put(viewer, unseen);
        });
        send(
                roomId,
                alley,
                alley.moved,
                viewer -> alley.unseen.containsKey(viewer) && !apart.containsKey(viewer),
                Set.of());
        apart.forEach((viewer, unseen) -> send(roomId, alley, alley.moved, viewer::equals, unseen));
    }

    private void send(
            UUID roomId,
            Alley alley,
            Collection<UUID> people,
            Predicate<UUID> to,
            Set<UUID> except) {
        var walkers =
                people.stream()
                        .filter(id -> !except.contains(id))
                        .map(id -> {
                            var spot = alley.spots.get(id);
                            return spot == null
                                    ? WalkerResponse.gone(id)
                                    : WalkerResponse.of(id, spot.at());
                        })
                        .toList();
        if (!walkers.isEmpty()) hub.publish(topic(roomId), frame(roomId, walkers), to);
    }

    private static Map<String, Object> frame(UUID roomId, List<WalkerResponse> walkers) {
        return Map.of("type", "people", "topic", topic(roomId), "data", walkers);
    }

    private static String topic(UUID roomId) {
        return RoomLiveServiceImpl.ALLEYS + ":" + roomId;
    }
}
