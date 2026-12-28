package com.bandup.modules.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.auth.BetterAuthAdapter;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import tools.jackson.databind.JsonNode;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ProfileTest {
    static final String PROFILE = "/profile";
    static final String LOCALE = "/profile/ui-locale";

    @Value("${local.server.port}")
    int port;

    @MockitoBean BetterAuthAdapter auth;
    @Autowired JdbcTemplate jdbc;
    ApiClient api;
    String me;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        PostgresTestBase.register(registry);
    }

    /** The cookie value doubles as the Better Auth user id. */
    @BeforeEach
    void signIn() {
        api = new ApiClient(port);
        me = UUID.randomUUID().toString();
        when(auth.verify(anyString()))
                .thenAnswer(call -> {
                    String id = call.getArgument(0);
                    return new BetterAuthAdapter.Result(
                            id, "Demo", id + "@example.test", Instant.now(), false, null);
                });
    }

    static String json(String name, String exam, String level, String date, String zone) {
        return """
        {"displayName":%s,"targetExam":%s,"targetLevel":%s,"examDate":%s,"explanationLocale":"vi","timezone":%s}
        """
                .formatted(quote(name), quote(exam), quote(level), quote(date), quote(zone));
    }

    static String quote(String value) {
        return value == null ? "null" : "\"" + value + "\"";
    }

    static String valid(String name) {
        return json(name, "VSTEP", "C1", null, "Asia/Ho_Chi_Minh");
    }

    int profiles(String user) {
        return jdbc.queryForObject(
                "SELECT count(*) FROM identity.learner_profile p JOIN identity.app_user u ON u.id = p.user_id"
                        + " WHERE u.auth_user_id = ?",
                Integer.class,
                user);
    }

    @Test
    void defaultsWithoutWriting() {
        var reply = api.send("GET", PROFILE, me, null);
        assertThat(reply.status()).isEqualTo(200);
        assertThat(reply.data().path("displayName").asString()).isEqualTo("Demo");
        assertThat(reply.data().path("explanationLocale").asString()).isEqualTo("vi");
        assertThat(reply.data().path("timezone").asString()).isEqualTo("Asia/Ho_Chi_Minh");
        for (String unset : new String[] {"uiLocale", "targetExam", "targetLevel", "examDate"})
            assertThat(reply.data().path(unset).isNull()).as(unset).isTrue();
        assertThat(Instant.parse(reply.data().path("joinedAt").asString()))
                .isEqualTo(
                        jdbc.queryForObject(
                                        "SELECT created_at FROM identity.app_user WHERE auth_user_id = ?",
                                        Timestamp.class,
                                        me)
                                .toInstant());
        assertThat(profiles(me)).isZero();
    }

    @Test
    void savingTheFormDoesNotChooseALocale() {
        assertThat(api.send("PUT", PROFILE, me, valid("  Nam  ")).status()).isEqualTo(200);
        var saved = api.send("GET", PROFILE, me, null).data();
        assertThat(saved.path("displayName").asString()).isEqualTo("Nam");
        assertThat(saved.path("uiLocale").isNull()).isTrue();
    }

    @Test
    void localeChangeSurvivesAStaleForm() {
        assertThat(api.send("PUT", LOCALE, me, "{\"uiLocale\":\"en\"}").status()).isEqualTo(200);
        var before = api.send("GET", PROFILE, me, null).data();
        assertThat(before.path("uiLocale").asString()).isEqualTo("en");
        assertThat(before.path("targetExam").isNull()).isTrue();
        assertThat(api.send("PUT", PROFILE, me, valid("Demo")).status()).isEqualTo(200);
        assertThat(api.send("GET", PROFILE, me, null).data().path("uiLocale").asString())
                .isEqualTo("en");
    }

    @ParameterizedTest
    @CsvSource(
            nullValues = "-",
            value = {
                "Demo,VSTEP,C2,UTC,INVALID_PROFILE",
                "Demo,IELTS,6.3,UTC,INVALID_PROFILE",
                "Demo,IELTS,0.5,UTC,INVALID_PROFILE",
                "Demo,IELTS,9.5,UTC,INVALID_PROFILE",
                "Demo,IELTS,B2,UTC,INVALID_PROFILE",
                "Demo,VSTEP,-,UTC,INVALID_PROFILE",
                "Demo,-,B2,UTC,INVALID_PROFILE",
                "Demo,VSTEP,B2,+07:00,INVALID_PROFILE",
                "Demo,VSTEP,B2,Mars/Base,INVALID_PROFILE",
                "Demo,VSTEP,B2,-,INVALID_REQUEST",
                "Demo,TOEIC,B2,UTC,INVALID_REQUEST",
                "'   ',VSTEP,B2,UTC,INVALID_REQUEST",
                "-,VSTEP,B2,UTC,INVALID_REQUEST"
            })
    void rejectsInvalidValues(String name, String exam, String level, String zone, String code) {
        var reply = api.send("PUT", PROFILE, me, json(name, exam, level, null, zone));
        assertThat(reply.status()).isEqualTo(400);
        assertThat(reply.error()).isEqualTo(code);
        if (code.equals("INVALID_PROFILE"))
            assertThat(reply.body().at("/error/details/field").asString())
                    .isEqualTo(
                            level != null && level.equals("B2") && "VSTEP".equals(exam)
                                    ? "timezone"
                                    : "targetLevel");
        assertThat(profiles(me)).isZero();
    }

    @Test
    void rejectsValuesPostgresCannotStore() {
        assertThat(api.send("PUT", PROFILE, me, valid("a\\u0000b")).status()).isEqualTo(400);
        String farAway = json("Demo", null, null, "+999999999-01-01", "UTC");
        var reply = api.send("PUT", PROFILE, me, farAway);
        assertThat(reply.status()).isEqualTo(400);
        assertThat(reply.body().at("/error/details/field").asString()).isEqualTo("examDate");
    }

    @Test
    void rejectsLongNamesAndUnknownLocales() {
        assertThat(api.send("PUT", PROFILE, me, valid("x".repeat(129))).status()).isEqualTo(400);
        assertThat(api.send("PUT", PROFILE, me, valid("x".repeat(128))).status()).isEqualTo(200);
        assertThat(api.send("PUT", LOCALE, me, "{\"uiLocale\":\"fr\"}").status()).isEqualTo(400);
        assertThat(api.send("PUT", LOCALE, me, "{}").status()).isEqualTo(400);
    }

    @Test
    void acceptsTargetsPastExamDatesAndClearing() {
        String yesterday = LocalDate.now().minusDays(1).toString();
        for (String[] target :
                new String[][] {
                    {"VSTEP", "C1"}, {"IELTS", "6.5"}, {"IELTS", "9.0"}, {null, null}
                }) {
            var reply =
                    api.send(
                            "PUT",
                            PROFILE,
                            me,
                            json("Demo", target[0], target[1], yesterday, "Europe/Paris"));
            assertThat(reply.status()).as(target[1]).isEqualTo(200);
            assertThat(reply.data().path("targetLevel").asString(null)).isEqualTo(target[1]);
            assertThat(reply.data().path("examDate").asString()).isEqualTo(yesterday);
        }
    }

    @Test
    void ignoresAnotherUsersId() {
        String other = UUID.randomUUID().toString();
        String otherId = api.send("GET", "/auth/me", other, null).data().path("id").asString();
        String forged =
                valid("Hacked")
                        .replaceFirst(
                                "\\{",
                                "{\"userId\":\"" + otherId + "\",\"id\":\"" + otherId + "\",");
        assertThat(api.send("PUT", PROFILE, me, forged).status()).isEqualTo(200);
        assertThat(api.send("GET", PROFILE, other, null).data().path("displayName").asString())
                .isEqualTo("Demo");
        assertThat(profiles(other)).isZero();
    }

    @Test
    void concurrentFirstWritesKeepOneProfile() throws Exception {
        api.send("GET", "/auth/me", me, null);
        var calls =
                IntStream.range(0, 8)
                        .<Callable<Integer>>mapToObj(
                                i -> () -> api.send("PUT", PROFILE, me, valid("N" + i)).status())
                        .toList();
        try (var pool = Executors.newFixedThreadPool(8)) {
            for (var result : pool.invokeAll(calls)) assertThat(result.get()).isEqualTo(200);
        }
        assertThat(profiles(me)).isEqualTo(1);
    }

    @Test
    void marksStayAcrossRepeatsAndOtherWrites() {
        assertThat(marks("GET", PROFILE, me, null)).isEmpty();
        assertThat(marks("PUT", PROFILE + "/onboarding/HABIT", me, null)).containsExactly("HABIT");
        var first = markedAt();
        assertThat(marks("PUT", PROFILE + "/onboarding/GOAL", me, null))
                .containsExactly("GOAL", "HABIT");
        assertThat(marks("PUT", PROFILE + "/onboarding/HABIT", me, null))
                .containsExactly("GOAL", "HABIT");
        assertThat(markedAt()).isEqualTo(first);
        assertThat(marks("PUT", PROFILE, me, valid("Demo"))).containsExactly("GOAL", "HABIT");
        assertThat(marks("GET", PROFILE, UUID.randomUUID().toString(), null)).isEmpty();
    }

    @Test
    void refusesUnknownMarksAndOtherOrigins() {
        assertThat(api.send("PUT", PROFILE + "/onboarding/NOPE", me, null).status()).isEqualTo(400);
        String goal = PROFILE + "/onboarding/GOAL";
        assertThat(api.send("PUT", goal, me, null, "https://evil.test", "fixture").status())
                .isEqualTo(403);
        assertThat(marks("GET", PROFILE, me, null)).isEmpty();
    }

    @Test
    void requiresSessionOriginAndCsrf() {
        assertThat(api.send("GET", PROFILE, null, null).status()).isEqualTo(401);
        assertThat(api.send("PUT", PROFILE, null, valid("Demo")).status()).isEqualTo(401);
        String body = valid("Demo");
        assertThat(api.send("PUT", PROFILE, me, body, ApiClient.ORIGIN, null).status())
                .isEqualTo(403);
        assertThat(api.send("PUT", PROFILE, me, body, "https://evil.test", "fixture").status())
                .isEqualTo(403);
    }

    private List<String> marks(String method, String path, String cookie, String json) {
        var reply = api.send(method, path, cookie, json);
        assertThat(reply.status()).isEqualTo(200);
        return reply.data().path("onboarding").valueStream().map(JsonNode::asString).toList();
    }

    private Timestamp markedAt() {
        return jdbc.queryForObject(
                "SELECT m.marked_at FROM identity.onboarding_mark m"
                        + " JOIN identity.app_user u ON u.id = m.user_id"
                        + " WHERE u.auth_user_id = ? AND m.mark = 'HABIT'",
                Timestamp.class,
                me);
    }
}
