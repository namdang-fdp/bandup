package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient;
import com.bandup.ApiClient.Reply;
import com.bandup.SocketClient;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.video.SfuServer;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import tools.jackson.databind.JsonNode;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.stream.StreamSupport;

/**
 * The running application with real Postgres and real sockets, shared by the room tests. The cookie
 * is the user's name, or "name.tab" for a second session. Sockets notice everything within seconds.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
public abstract class RoomTestBase {
    protected static final String ORIGIN = "http://localhost:3000";
    protected static final Duration GRACE = Duration.ofMillis(1500);

    /** Forwards the media of every call in these tests. */
    protected static final SfuServer SFU = new SfuServer();

    /** Cookies whose session ended. */
    protected static final Set<String> ENDED = ConcurrentHashMap.newKeySet();

    @Value("${local.server.port}")
    protected int port;

    @MockitoBean protected BetterAuthAdapter auth;
    @Autowired protected JdbcTemplate jdbc;
    @Autowired protected ConfigurableApplicationContext context;
    protected ApiClient api;
    private final List<SocketClient> sockets = new ArrayList<>();

    @DynamicPropertySource
    static void stack(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "study_rooms");
        registry.add("ROOM_ENABLED", () -> "true");
        registry.add("bandup.realtime.grace", GRACE::toString);
        registry.add("bandup.realtime.recheck", () -> "PT1S");
        registry.add("bandup.realtime.beat", () -> "PT1S");
        registry.add("bandup.realtime.silence", () -> "PT4S");
        // Tests run the jobs themselves.
        registry.add("bandup.room.keep-interval", () -> "P1D");
        registry.add("bandup.room.sweep", () -> "P1D");
        registry.add("bandup.room.alley.sweep", () -> "P1D");
        registry.add("bandup.room.call.sweep", () -> "P1D");
        registry.add("bandup.room.call.meter", () -> "P1D");
        registry.add("bandup.room.call.measure", () -> "P1D");
        registry.add("ROOM_VIDEO_ENABLED", () -> "true");
        registry.add("CLOUDFLARE_SFU_APP_ID", () -> SfuServer.APP);
        registry.add("CLOUDFLARE_SFU_APP_TOKEN", () -> SfuServer.TOKEN);
        registry.add("CLOUDFLARE_TURN_KEY_ID", () -> SfuServer.TURN_KEY);
        registry.add("CLOUDFLARE_TURN_TOKEN", () -> SfuServer.TURN_TOKEN);
        registry.add("bandup.video.cloudflare.base-url", SFU::url);
        registry.add("bandup.rate-limit.user.per-minute", () -> "6000");
    }

    @BeforeEach
    void signIn() {
        ENDED.clear();
        SFU.reset();
        truncate();
        jdbc.update("DELETE FROM community.block");
        jdbc.update("DELETE FROM community.friendship");
        // New accounts for every test, so none runs into the limits the last one used up.
        for (String table : List.of("user_role", "learner_profile", "app_user"))
            jdbc.update("DELETE FROM identity." + table);
        api = new ApiClient(port);
        when(auth.verify(anyString()))
                .thenAnswer(call -> {
                    String cookie = call.getArgument(0);
                    if (ENDED.contains(cookie))
                        return new BetterAuthAdapter.Result(null, null, null, null, false, null);
                    String id = cookie.split("\\.")[0];
                    return new BetterAuthAdapter.Result(
                            id, id, id + "@example.test", Instant.now(), true, null);
                });
    }

    /** A listener of the last test may still hold some of these tables. */
    private void truncate() {
        for (int attempt = 1; ; attempt++) {
            try {
                jdbc.execute(
                        "TRUNCATE room.room, room.study_timer, room.study_session, room.study_task,"
                                + " room.call_hidden, room.call_lock, room.call_usage,"
                                + " room.call_measure, room.call_minutes CASCADE");
                return;
            } catch (PessimisticLockingFailureException e) {
                if (attempt == 5) throw e;
                SocketClient.pause(100);
            }
        }
    }

    @AfterEach
    void closeSockets() {
        sockets.forEach(SocketClient::drop);
        sockets.clear();
    }

    protected String userId(String user) {
        return api.send("GET", "/auth/me", user, null).data().path("id").asString();
    }

    /** Through the API, as an account has no profile to update before it saves one. */
    protected void livesIn(String user, String zone) {
        String name = ok(get(user, "/profile")).path("displayName").asString();
        ok(
                put(
                        user,
                        "/profile",
                        "{\"displayName\":\"%s\",\"explanationLocale\":\"vi\",\"timezone\":\"%s\"}"
                                .formatted(name, zone)));
    }

    protected Reply get(String user, String path) {
        return api.send("GET", path, user, null);
    }

    protected Reply post(String user, String path, String json) {
        return api.send("POST", path, user, json);
    }

    protected Reply put(String user, String path, String json) {
        return api.send("PUT", path, user, json);
    }

    protected Reply delete(String user, String path) {
        return api.send("DELETE", path, user, null);
    }

    protected static JsonNode ok(Reply reply) {
        assertThat(reply.status()).as(reply.body().toString()).isBetween(200, 201);
        return reply.data();
    }

    protected static void refused(Reply reply, int status, String code) {
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(status);
        assertThat(reply.error()).isEqualTo(code);
    }

    protected static String room(String name, String privacy, int seats) {
        return """
        {"name":"%s","privacy":"%s","maxMembers":%d}
        """
                .formatted(name, privacy, seats);
    }

    /** Opens a room and returns its id. */
    protected String open(String host, String privacy, int seats) {
        return ok(post(host, "/rooms", room(host + "'s room", privacy, seats)))
                .path("id")
                .asString();
    }

    protected Reply enter(String user, String roomId, String code) {
        return post(
                user,
                "/rooms/" + roomId + "/join",
                code == null ? "{}" : "{\"code\":\"" + code + "\"}");
    }

    /** A public room of the first one with all the others in it. */
    protected String together(String host, String... guests) {
        String id = open(host, "PUBLIC", 50);
        for (String guest : guests) ok(enter(guest, id, null));
        return id;
    }

    protected SocketClient connect(String cookie) {
        var socket = SocketClient.open(port, ORIGIN, cookie);
        sockets.add(socket);
        return socket;
    }

    /** A tab with the room open. */
    protected SocketClient visit(String cookie, String roomId) {
        var socket = connect(cookie).join("room:" + roomId);
        socket.await("joined");
        return socket;
    }

    protected void befriend(String a, String b) {
        jdbc.update(
                "INSERT INTO community.friendship (id, requester_id, addressee_id, status, requested_at)"
                        + " VALUES (?, ?::uuid, ?::uuid, 'ACCEPTED', now())",
                UUID.randomUUID(),
                userId(a),
                userId(b));
    }

    protected void block(String a, String b) {
        ok(put(a, "/friends/" + userId(b) + "/block", null));
    }

    protected Reply press(String user, String roomId, String action) {
        String path = "/rooms/" + roomId + "/timer";
        return press(user, path, ok(get(user, path)).path("version").asInt(), action);
    }

    protected Reply press(String user, String path, int version, String action) {
        return post(user, path, "{\"action\":\"%s\",\"version\":%d}".formatted(action, version));
    }

    /** As if everything about studying had happened earlier. Who is here now stays here. */
    protected void rewind(int minutes) {
        jdbc.update(
                "UPDATE room.study_timer SET running_since = running_since - make_interval(mins => ?),"
                        + " ends_at = ends_at - make_interval(mins => ?)",
                minutes,
                minutes);
        jdbc.update(
                "UPDATE room.study_session SET started_at = started_at - make_interval(mins => ?)",
                minutes);
        jdbc.update(
                "UPDATE room.study_interval SET started_at = started_at - make_interval(mins => ?),"
                        + " ended_at = ended_at - make_interval(mins => ?)",
                minutes,
                minutes);
    }

    /** Minutes of finished focus. */
    protected long focused(String user) {
        return jdbc.queryForObject(
                "SELECT coalesce(round(sum(extract(epoch FROM ended_at - started_at)) / 60), 0)"
                        + " FROM room.study_interval WHERE user_id = ?::uuid AND ended_at IS NOT NULL",
                Long.class,
                userId(user));
    }

    protected boolean focusing(String user) {
        return ok(get(user, "/study")).at("/session/focusing").asBoolean(false);
    }

    /** A published test, without questions. */
    protected String test(String title) {
        var id = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO content.test (id, exam_code, kind, title, status, source_type, created_by,"
                        + " published_at, created_at, updated_at) VALUES (?, 'VSTEP', 'FULL', ?,"
                        + " 'PUBLISHED', 'COMMUNITY', ?, now(), now(), now())",
                id,
                title,
                UUID.randomUUID());
        return id.toString();
    }

    /** An attempt with 30 of 40 points in reading, or an open one for null. */
    protected String attempt(String user, String testId, Instant submittedAt) {
        var id = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO practice.attempt (id, user_id, test_id, exam_code, mode, status, started_at,"
                        + " submitted_at, created_at, updated_at) VALUES (?, ?::uuid, ?::uuid, 'VSTEP',"
                        + " 'PRACTICE', ?, now() - interval '3 hours', ?, now(), now())",
                id,
                userId(user),
                testId,
                submittedAt == null ? "IN_PROGRESS" : "SUBMITTED",
                submittedAt == null ? null : Timestamp.from(submittedAt));
        if (submittedAt != null)
            jdbc.update(
                    "INSERT INTO practice.score_result (id, attempt_id, skill, scoring_policy, scale,"
                            + " raw_score, max_score, scaled_score, is_estimate, computed_at)"
                            + " VALUES (?, ?, 'READING', 'VSTEP_V1', 'VSTEP_10', 30, 40, 7.5, false, now())",
                    UUID.randomUUID(),
                    id);
        return id.toString();
    }

    protected static List<String> each(JsonNode list, String field) {
        return StreamSupport.stream(list.spliterator(), false)
                .map(row -> row.path(field).asString())
                .toList();
    }

    protected static void eventually(Runnable check) {
        long until = System.nanoTime() + Duration.ofSeconds(6).toNanos();
        while (true) {
            try {
                check.run();
                return;
            } catch (AssertionError e) {
                if (System.nanoTime() > until) throw e;
                SocketClient.pause(30);
            }
        }
    }

    protected static <T> List<T> atOnce(List<Callable<T>> calls) throws Exception {
        List<T> results = new ArrayList<>();
        try (var pool = Executors.newFixedThreadPool(calls.size())) {
            for (var result : pool.invokeAll(calls)) results.add(result.get());
        }
        return results;
    }
}
