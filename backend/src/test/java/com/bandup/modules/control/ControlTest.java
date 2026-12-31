package com.bandup.modules.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.control.service.impl.FeatureServiceImpl;
import com.bandup.modules.control.service.impl.SettingServiceImpl;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"bandup.control.rooms=true", "bandup.control.calls=false"})
class ControlTest {
    @Value("${local.server.port}")
    int port;

    @MockitoBean BetterAuthAdapter auth;
    @Autowired JdbcTemplate jdbc;
    @Autowired ControlApi control;
    @Autowired ConfigurableApplicationContext context;
    ApiClient api;
    UUID learner;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "admin_control");
    }

    @BeforeEach
    void signIn() {
        jdbc.update("DELETE FROM control.feature_person");
        jdbc.update("DELETE FROM control.admin_action");
        jdbc.update("DELETE FROM control.announcement");
        jdbc.update("UPDATE control.feature SET level = 'EVERYONE'");
        api = new ApiClient(port);
        when(auth.verify(anyString()))
                .thenAnswer(call -> {
                    String id = call.getArgument(0);
                    return new BetterAuthAdapter.Result(
                            id, id, id + "@example.test", Instant.now(), true, null);
                });
        var admin = me("admin");
        jdbc.update(
                "INSERT INTO identity.user_role (user_id, role_id, granted_at)"
                        + " SELECT ?, id, now() FROM identity.role WHERE code = 'ADMIN' ON CONFLICT DO NOTHING",
                admin);
        learner = me("learner");
    }

    UUID me(String user) {
        return UUID.fromString(
                api.send("GET", "/auth/me", user, null).data().path("id").asString());
    }

    ApiClient.Reply admin(String method, String path, String json) {
        return api.send(method, "/admin" + path, "admin", json);
    }

    void level(String feature, String level) {
        assertThat(admin("PUT", "/features/" + feature, "{\"level\":\"" + level + "\"}").status())
                .isEqualTo(200);
    }

    @Test
    void theEnvironmentCountsOnlyAtTheFirstStart() {
        level("ROOMS", "OFF");
        admin("PUT", "/settings", "{\"amounts\":{\"FREE_WRITING_DAY\":7}}");
        // The same as another start: every row is already there.
        context.getBean(FeatureServiceImpl.class).seed();
        context.getBean(SettingServiceImpl.class).seed();
        assertThat(control.open(ControlApi.ROOMS, learner)).isFalse();
        assertThat(control.amount(ControlApi.FREE_WRITING_DAY)).contains(new BigDecimal("7.00"));
        assertThat(control.amount(ControlApi.AI_CAP_USD)).isEmpty();
    }

    @Test
    void aNewFeatureOpensOnASiteThatRunsAlready() {
        level("ROOMS", "OFF");
        jdbc.update("DELETE FROM control.feature WHERE code = 'MOCK_EXAM'");
        context.getBean(FeatureServiceImpl.class).seed();
        assertThat(control.open(ControlApi.MOCK_EXAM, learner)).isTrue();
        assertThat(control.open(ControlApi.ROOMS, learner)).isFalse();
    }

    @Test
    void theAlleyWaitsForAnAdministrator() {
        jdbc.update("DELETE FROM control.feature WHERE code = 'ALLEY'");
        context.getBean(FeatureServiceImpl.class).seed();
        assertThat(control.open(ControlApi.ALLEY, learner)).isFalse();
        level("ALLEY", "EVERYONE");
        assertThat(control.open(ControlApi.ALLEY, learner)).isTrue();
        level("ROOMS", "OFF");
        assertThat(control.open(ControlApi.ALLEY, learner)).isFalse();
    }

    /** The version before still reads this switch, so it stays in the database. */
    @Test
    void theSwitchOfWordMeaningsIsNoLongerShown() {
        admin("PUT", "/features/WORD_MEANINGS/people/" + learner, "{}");
        var codes =
                admin("GET", "/features", null)
                        .data()
                        .valueStream()
                        .map(feature -> feature.path("code").asString())
                        .toList();
        assertThat(codes).contains("AI", "TOM").doesNotContain("WORD_MEANINGS");
        assertThat(admin("GET", "/users/" + learner + "/features", null).data()).isEmpty();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM control.feature WHERE code = 'WORD_MEANINGS'",
                                Integer.class))
                .isEqualTo(1);
    }

    @Test
    void threeLevelsAndNobodyIsChosenByRole() {
        var administrator = me("admin");
        for (var user : new UUID[] {learner, administrator, null})
            assertThat(control.open(ControlApi.SPEAKING_ROOM, user)).isTrue();
        level("SPEAKING_ROOM", "CHOSEN");
        assertThat(control.open(ControlApi.SPEAKING_ROOM, learner)).isFalse();
        assertThat(control.open(ControlApi.SPEAKING_ROOM, administrator)).isFalse();
        admin("PUT", "/features/SPEAKING_ROOM/people/" + learner, "{\"note\":\"tries it\"}");
        assertThat(control.open(ControlApi.SPEAKING_ROOM, learner)).isTrue();
        assertThat(control.open(ControlApi.SPEAKING_ROOM, null)).isFalse();
        level("SPEAKING_ROOM", "OFF");
        assertThat(control.open(ControlApi.SPEAKING_ROOM, learner)).isFalse();
        level("SPEAKING_ROOM", "CHOSEN");
        assertThat(control.open(ControlApi.SPEAKING_ROOM, learner)).as("the list stays").isTrue();
        admin("DELETE", "/features/SPEAKING_ROOM/people/" + learner, null);
        assertThat(control.open(ControlApi.SPEAKING_ROOM, learner)).isFalse();
    }

    @Test
    void aChosenPersonLosesTheFeatureWhenTheTimeRunsOut() {
        level("ROOMS", "CHOSEN");
        String path = "/features/ROOMS/people/" + learner;
        assertThat(admin("PUT", path, "{\"endsAt\":\"2020-01-01T00:00:00Z\"}").status())
                .isEqualTo(400);
        admin("PUT", path, "{\"endsAt\":\"2099-01-01T00:00:00Z\"}");
        assertThat(control.openTo(learner)).contains("ROOMS");
        jdbc.update("UPDATE control.feature_person SET ends_at = now() - interval '1 second'");
        assertThat(control.openTo(learner)).doesNotContain("ROOMS");
        assertThat(admin("GET", "/features/ROOMS/people", null).data()).hasSize(1);
        assertThat(admin("GET", "/features", null).data().get(0).path("people").asInt()).isZero();
    }

    @Test
    void aParentClosesWhatIsBelowIt() {
        level("AI", "OFF");
        assertThat(control.openTo(learner))
                .containsExactlyInAnyOrder("ROOMS", "CALLS", "ALLEY", "MOCK_EXAM", "SIGN_UP");
        assertThat(control.running(ControlApi.SHADOWING)).isFalse();
        level("AI", "EVERYONE");
        level("ROOMS", "CHOSEN");
        assertThat(control.open(ControlApi.CALLS, learner)).isFalse();
        assertThat(control.running(ControlApi.CALLS)).isTrue();
        for (String all : new String[] {"AI", "SIGN_UP"}) {
            var reply = admin("PUT", "/features/" + all, "{\"level\":\"CHOSEN\"}");
            assertThat(reply.error()).isEqualTo("LEVEL_NOT_POSSIBLE");
        }
    }

    @Test
    void limitsAreCheckedTogether() {
        assertThat(save("{\"CALL_VIDEO_GB\":990}").error()).isEqualTo("CAPS_CROSSED");
        assertThat(control.amount(ControlApi.CALL_VIDEO_GB)).contains(new BigDecimal("900.00"));
        assertThat(save("{\"CALL_VIDEO_GB\":990,\"CALL_AUDIO_GB\":995}").status()).isEqualTo(200);
        assertThat(save("{\"CALL_VIDEO_GB\":900,\"CALL_AUDIO_GB\":980}").status()).isEqualTo(200);
        for (String bad :
                new String[] {
                    "{\"AI_DAY_USD\":null}",
                    "{\"AI_DAY_USD\":-1}",
                    "{\"AI_DAY_USD\":1.234}",
                    "{\"FREE_WRITING_DAY\":1.5}",
                    "{\"WHATEVER\":1}",
                    "{}"
                }) assertThat(save(bad).status()).as(bad).isEqualTo(400);
        assertThat(save("{\"AI_CAP_USD\":12.5}").status()).isEqualTo(200);
        assertThat(control.amount(ControlApi.AI_CAP_USD)).contains(new BigDecimal("12.50"));
        assertThat(save("{\"AI_CAP_USD\":null}").status()).isEqualTo(200);
        assertThat(control.amount(ControlApi.AI_CAP_USD)).isEmpty();
    }

    ApiClient.Reply save(String amounts) {
        return admin("PUT", "/settings", "{\"amounts\":" + amounts + "}");
    }

    @Test
    void everyChangeIsInTheHistoryOnce() {
        level("ROOMS", "OFF");
        level("ROOMS", "OFF");
        admin("PUT", "/features/ROOMS/people/" + learner, "{}");
        var all = admin("GET", "/history", null);
        assertThat(all.body().at("/meta/total").asInt()).isEqualTo(2);
        assertThat(all.data().get(1).path("detail").asString()).isEqualTo("ROOMS: EVERYONE → OFF");
        assertThat(admin("GET", "/history?targetId=" + learner, null).data()).hasSize(1);
    }

    @Test
    void oneAnnouncementAtATime() {
        assertThat(admin("GET", "/announcement", null).data().isMissingNode()).isTrue();
        admin("PUT", "/announcement", "{\"text\":\"Bảo trì lúc 2 giờ\"}");
        admin("PUT", "/announcement", "{\"text\":\"Xong rồi\",\"textEn\":\"Done\"}");
        assertThat(control.announcement().orElseThrow().textEn()).isEqualTo("Done");
        jdbc.update("UPDATE control.announcement SET ends_at = now()");
        assertThat(control.announcement()).isEmpty();
        admin("DELETE", "/announcement", null);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM control.announcement", int.class))
                .isZero();
    }

    @Test
    void visitorsMayAskAboutSignUpAndNothingElse() {
        assertThat(api.send("GET", "/sign-up", null, null).data().path("open").asBoolean())
                .isTrue();
        level("SIGN_UP", "OFF");
        assertThat(api.send("GET", "/sign-up", null, null).data().path("open").asBoolean())
                .isFalse();
        String person = "/features/ROOMS/people/" + learner;
        for (String[] call :
                new String[][] {
                    {"GET", "/features"},
                    {"PUT", "/features/ROOMS"},
                    {"GET", "/features/ROOMS/people"},
                    {"PUT", person},
                    {"DELETE", person},
                    {"GET", "/users/" + learner + "/features"},
                    {"GET", "/settings"},
                    {"PUT", "/settings"},
                    {"GET", "/announcement"},
                    {"PUT", "/announcement"},
                    {"DELETE", "/announcement"},
                    {"GET", "/history"}
                }) {
            String path = "/admin" + call[1];
            assertThat(api.send(call[0], path, null, "{}").status()).isEqualTo(401);
            assertThat(api.send(call[0], path, "learner", "{}").status()).isIn(400, 403);
        }
    }
}
