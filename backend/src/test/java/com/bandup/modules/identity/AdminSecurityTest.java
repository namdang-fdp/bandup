package com.bandup.modules.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient;
import com.bandup.ApiClient.Reply;
import com.bandup.CommittedEvents;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.auth.BetterAuthAdapter.AdminCommand;
import com.bandup.infrastructure.auth.BetterAuthAdapter.AdminOutcome;
import com.bandup.modules.identity.event.AccountLockedEvent;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class AdminSecurityTest {
    @Value("${local.server.port}")
    int port;

    @MockitoBean BetterAuthAdapter auth;
    @Autowired JdbcTemplate jdbc;
    @Autowired ConfigurableApplicationContext context;
    ApiClient api;
    String learner;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "admin_security");
    }

    /** Cookies look like "name", "name.nomfa" or "name.old"; the name is the Better Auth id. */
    @BeforeEach
    void signIn() {
        jdbc.update("DELETE FROM identity.user_role");
        jdbc.update("DELETE FROM identity.learner_profile");
        jdbc.update("DELETE FROM identity.app_user");
        api = new ApiClient(port);
        when(auth.verify(anyString()))
                .thenAnswer(call -> {
                    String cookie = call.getArgument(0);
                    String id = cookie.split("\\.")[0];
                    var signedInAt =
                            Instant.now().minus(Duration.ofHours(cookie.endsWith(".old") ? 13 : 0));
                    return new BetterAuthAdapter.Result(
                            id,
                            id,
                            id + "@example.test",
                            signedInAt,
                            !cookie.endsWith(".nomfa"),
                            null);
                });
        when(auth.administer(any())).thenReturn(AdminOutcome.DONE);
        signUp("admin", "ADMIN");
        learner = signUp("learner");
    }

    String signUp(String user, String... roles) {
        String id = api.send("GET", "/auth/me", user, null).data().path("id").asString();
        for (String role : roles)
            jdbc.update(
                    "INSERT INTO identity.user_role (user_id, role_id, granted_at)"
                            + " SELECT ?::uuid, id, now() FROM identity.role WHERE code = ?",
                    id,
                    role);
        return id;
    }

    static String json(String action) {
        return """
        {"action":"%s","reason":"POLICY","code":"123456","email":"learner@example.test"}
        """
                .formatted(action);
    }

    Reply send(String cookie, String userId, String json) {
        return api.send("POST", "/admin/users/" + userId + "/security-actions", cookie, json);
    }

    String status() {
        return jdbc.queryForObject(
                "SELECT status FROM identity.app_user WHERE id = ?::uuid", String.class, learner);
    }

    @Test
    void onlyFullAdminsPass() {
        signUp("reviewer", "CONTENT_REVIEWER");
        assertThat(send(null, learner, json("LOCK")).status()).isEqualTo(401);
        for (String user : List.of("learner", "reviewer", "admin.nomfa", "admin.old")) {
            var reply = send(user, learner, json("LOCK"));
            assertThat(reply.status()).as(user).isEqualTo(403);
            assertThat(reply.error()).isEqualTo("FORBIDDEN");
        }
        verify(auth, never()).administer(any());
        assertThat(send("admin", learner, json("LOCK")).status()).isEqualTo(200);
    }

    @Test
    void statusFollowsLockAndUnlockOnly() {
        for (var step :
                List.of(
                        List.of("REVOKE_SESSIONS", "ACTIVE"),
                        List.of("LOCK", "SUSPENDED"),
                        List.of("RESET_TWO_FACTOR", "SUSPENDED"),
                        List.of("UNLOCK", "ACTIVE"))) {
            var reply = send("admin", learner, json(step.get(0)));
            assertThat(reply.status()).as(step.get(0)).isEqualTo(200);
            assertThat(reply.data().path("status").asString()).isEqualTo(step.get(1));
            assertThat(status()).isEqualTo(step.get(1));
        }
    }

    @Test
    void tellsOtherModulesToCloseWhatIsOpen() {
        try (var locked = new CommittedEvents<>(context, AccountLockedEvent.class)) {
            for (String action : List.of("UNLOCK", "RESET_TWO_FACTOR"))
                assertThat(send("admin", learner, json(action)).status()).isEqualTo(200);
            assertThat(locked.all()).isEmpty();
            for (String action : List.of("LOCK", "REVOKE_SESSIONS"))
                assertThat(send("admin", learner, json(action)).status()).isEqualTo(200);
            assertThat(locked.all())
                    .extracting(event -> event.userId().toString())
                    .containsExactly(learner, learner);
        }
    }

    @Test
    void sendsBetterAuthIdsAndTheUsersLanguage() {
        send("admin", learner, json("REVOKE_SESSIONS"));
        verify(auth)
                .administer(
                        new AdminCommand(
                                "revoke",
                                "admin",
                                "learner",
                                "POLICY",
                                "123456",
                                "learner@example.test",
                                "vi"));
        var saved = api.send("PUT", "/profile/ui-locale", "learner", "{\"uiLocale\":\"en\"}");
        assertThat(saved.status()).isEqualTo(200);
        String reset =
                "{\"action\":\"RESET_TWO_FACTOR\",\"reason\":\"Mất điện thoại\",\"code\":\"1\",\"email\":\"a@b.c\"}";
        send("admin", learner, reset);
        verify(auth)
                .administer(
                        new AdminCommand(
                                "recovery",
                                "admin",
                                "learner",
                                "Mất điện thoại",
                                "1",
                                "a@b.c",
                                "en"));
    }

    @Test
    void refusesOwnAccountOtherAdminsAndUnknownUsers() {
        String admin = signUp("admin");
        String second = signUp("second", "ADMIN");
        String deleted = signUp("deleted");
        jdbc.update("UPDATE identity.app_user SET status = 'DELETED' WHERE id = ?::uuid", deleted);
        for (String action : List.of("LOCK", "UNLOCK", "REVOKE_SESSIONS", "RESET_TWO_FACTOR")) {
            var own = send("admin", admin, json(action));
            assertThat(own.status()).isEqualTo(409);
            assertThat(own.error()).isEqualTo("OWN_ACCOUNT");
            var other = send("admin", second, json(action));
            assertThat(other.status()).isEqualTo(409);
            assertThat(other.error()).isEqualTo("TARGET_IS_ADMIN");
            for (String unknown : List.of(deleted, UUID.randomUUID().toString()))
                assertThat(send("admin", unknown, json(action)).status()).isEqualTo(404);
        }
        verify(auth, never()).administer(any());
    }

    @ParameterizedTest
    @CsvSource({"INVALID_CODE, 403", "EMAIL_MISMATCH, 409", "NO_TWO_FACTOR, 409", "NOT_FOUND, 404"})
    void passesOnWhyTheAuthServiceRefused(AdminOutcome outcome, int expected) {
        when(auth.administer(any())).thenReturn(outcome);
        var reply = send("admin", learner, json("LOCK"));
        assertThat(reply.status()).isEqualTo(expected);
        assertThat(reply.error()).isEqualTo(outcome.name());
        assertThat(status()).isEqualTo("ACTIVE");
    }

    @Test
    void anUnclearAnswerChangesNothingAndCanBeRepeated() {
        when(auth.administer(any())).thenThrow(new IllegalStateException());
        var reply = send("admin", learner, json("LOCK"));
        assertThat(reply.status()).isEqualTo(503);
        assertThat(reply.error()).isEqualTo("AUTH_UNAVAILABLE");
        assertThat(status()).isEqualTo("ACTIVE");
    }

    @Test
    void rejectsInvalidInput() {
        for (String bad :
                List.of(
                        "{}",
                        json("DELETE"),
                        json("LOCK").replace("123456", " "),
                        json("LOCK").replace("123456", "1".repeat(65)),
                        json("LOCK").replace("POLICY", " "),
                        json("LOCK").replace("POLICY", "x".repeat(201)),
                        json("RESET_TWO_FACTOR").replace("learner@example.test", " "),
                        "{\"action\":\"RESET_TWO_FACTOR\",\"reason\":\"POLICY\",\"code\":\"1\"}"))
            assertThat(send("admin", learner, bad).status()).as(bad).isEqualTo(400);
        verify(auth, never()).administer(any());
    }

    @Test
    void limitsHowFastCodesCanBeTried() {
        when(auth.administer(any())).thenReturn(AdminOutcome.INVALID_CODE);
        for (int i = 0; i < 5; i++)
            assertThat(send("admin", learner, json("LOCK")).status()).isEqualTo(403);
        when(auth.administer(any())).thenReturn(AdminOutcome.DONE);
        var reply = send("admin", learner, json("LOCK"));
        assertThat(reply.status()).isEqualTo(429);
        assertThat(reply.body().at("/error/details/retryAfterSeconds").asInt()).isPositive();
        assertThat(status()).isEqualTo("ACTIVE");
    }

    @Test
    void neverRevivesAnAccountDeletedMeanwhile() {
        when(auth.administer(any()))
                .thenAnswer(call -> {
                    jdbc.update(
                            "UPDATE identity.app_user SET status = 'DELETED' WHERE id = ?::uuid",
                            learner);
                    return AdminOutcome.DONE;
                });
        assertThat(send("admin", learner, json("UNLOCK")).data().path("status").asString())
                .isEqualTo("DELETED");
        assertThat(status()).isEqualTo("DELETED");
    }
}
