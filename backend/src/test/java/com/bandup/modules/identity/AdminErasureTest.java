package com.bandup.modules.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient;
import com.bandup.ApiClient.Reply;
import com.bandup.FastJobPolling;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.auth.BetterAuthAdapter.AdminCommand;
import com.bandup.infrastructure.auth.BetterAuthAdapter.AdminOutcome;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.identity.job.ErasureClockJob;
import com.bandup.modules.identity.service.AccountErasureService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "bandup.erasure.interval=P1D",
            "jobrunr.background-job-server.poll-interval-in-seconds=5"
        })
@ExtendWith(OutputCaptureExtension.class)
@Import(FastJobPolling.class)
class AdminErasureTest {
    @Value("${local.server.port}")
    int port;

    @MockitoBean BetterAuthAdapter auth;
    @MockitoBean ObjectStorage storage;
    @Autowired JdbcTemplate jdbc;
    @Autowired ErasureClockJob clock;
    @Autowired AccountErasureService erasures;
    ApiClient api;
    String learner;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "admin_erasure");
    }

    @BeforeEach
    void signIn() {
        for (String table :
                List.of("account_erasure", "user_role", "learner_profile", "api_token", "app_user"))
            jdbc.update("DELETE FROM identity." + table);
        jdbc.update("DELETE FROM control.admin_action");
        api = new ApiClient(port);
        when(storage.configured()).thenReturn(true);
        when(auth.verify(anyString()))
                .thenAnswer(call -> {
                    String id = call.getArgument(0);
                    return new BetterAuthAdapter.Result(
                            id, id, id + "@example.test", Instant.now(), true, null);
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

    static final String ORDER =
            """
            {"email":"learner@example.test","reason":"Asked by mail","code":"123456"}
            """;
    static final String CODE = "{\"code\":\"654321\"}";

    Reply post(String user, String target, String step, String json) {
        return api.send("POST", "/admin/users/" + target + "/erasure" + step, user, json);
    }

    Reply ordered() {
        var reply = post("admin", learner, "", ORDER);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply;
    }

    Reply progress() {
        return api.send("GET", "/admin/users/" + learner + "/erasure", "admin", null);
    }

    String status() {
        return progress().data().path("status").asString();
    }

    String account() {
        return jdbc.queryForObject(
                "SELECT status FROM identity.app_user WHERE id = ?::uuid", String.class, learner);
    }

    void dayPasses() {
        jdbc.update("UPDATE identity.account_erasure SET starts_at = now() - interval '1 second'");
    }

    @Test
    void locksAtOnceAndDeletesADayLater(CapturedOutput output) {
        var order = ordered().data();
        assertThat(order.path("status").asString()).isEqualTo("WAITING");
        assertThat(Instant.parse(order.path("startsAt").asString()))
                .isBetween(
                        Instant.now().plus(Duration.ofMinutes(1435)),
                        Instant.now().plus(Duration.ofHours(24)));
        assertThat(account()).isEqualTo("SUSPENDED");
        verify(auth)
                .administer(
                        new AdminCommand(
                                "erase",
                                "admin",
                                "learner",
                                "Asked by mail",
                                "123456",
                                "learner@example.test",
                                "vi"));
        assertThat(post("admin", learner, "", ORDER).error()).isEqualTo("ERASURE_PENDING");

        clock.run();
        assertThat(status()).isEqualTo("WAITING");
        dayPasses();
        clock.run();
        clock.run();
        await().atMost(Duration.ofSeconds(30)).until(() -> status().equals("DONE"));

        assertThat(progress().data().path("steps").valueStream())
                .hasSize(16)
                .allMatch(step -> step.path("state").asString().equals("DONE"));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM identity.app_user WHERE id = ?::uuid",
                                Integer.class,
                                learner))
                .isZero();
        verify(auth).erase(any(), eq("learner"), eq("vi"), eq(false));
        assertThat(output).doesNotContain("learner@example.test").doesNotContain("Asked by mail");
        assertThat(
                        jdbc.queryForList(
                                "SELECT to_jsonb(a)::text FROM control.admin_action a",
                                String.class))
                .hasSize(1)
                .noneMatch(row -> row.contains("@") || row.contains("Asked by mail"));

        // The same address signs up again and is somebody new.
        assertThat(signUp("learner")).isNotEqualTo(learner);
    }

    @Test
    void takenBackWithinADayNothingIsLost() {
        ordered();
        var cancelled = post("admin", learner, "/cancel", CODE);
        assertThat(cancelled.status()).as(cancelled.body().toString()).isEqualTo(200);
        assertThat(cancelled.data().path("status").asString()).isEqualTo("CANCELLED");
        assertThat(account()).isEqualTo("ACTIVE");
        verify(auth)
                .administer(
                        new AdminCommand(
                                "spare",
                                "admin",
                                "learner",
                                "Deletion taken back",
                                "654321",
                                null,
                                "vi"));
        dayPasses();
        clock.run();
        assertThat(status()).isEqualTo("CANCELLED");
        assertThat(signUp("learner")).isEqualTo(learner);
        verify(auth, never()).erase(any(), any(), any(), anyBoolean());
        // It can be ordered again.
        ordered();
    }

    @Test
    void anAccountThatWasLockedBeforeStaysLocked() {
        jdbc.update(
                "UPDATE identity.app_user SET status = 'SUSPENDED' WHERE id = ?::uuid", learner);
        ordered();
        assertThat(post("admin", learner, "/cancel", CODE).status()).isEqualTo(200);
        assertThat(account()).isEqualTo("SUSPENDED");
    }

    @Test
    void afterADayThereIsNoWayBack() {
        ordered();
        dayPasses();
        var reply = post("admin", learner, "/cancel", CODE);
        assertThat(reply.status()).isEqualTo(409);
        assertThat(reply.error()).isEqualTo("ERASURE_STARTED");
        var unlock =
                api.send(
                        "POST",
                        "/admin/users/" + learner + "/security-actions",
                        "admin",
                        "{\"action\":\"UNLOCK\",\"reason\":\"x\",\"code\":\"1\"}");
        assertThat(unlock.error()).isEqualTo("ERASURE_PENDING");
        assertThat(account()).isEqualTo("SUSPENDED");
    }

    @Test
    void showsWhereItStoppedAndGoesOnFromThere() {
        doThrow(new IllegalStateException("learner@example.test"))
                .when(auth)
                .erase(any(), any(), any(), anyBoolean());
        ordered();
        assertThat(post("admin", learner, "/retry", null).error()).isEqualTo("ERASURE_NOT_FAILED");
        dayPasses();
        clock.run();
        await().atMost(Duration.ofSeconds(30)).until(() -> status().equals("FAILED"));
        var failed =
                progress()
                        .data()
                        .path("steps")
                        .valueStream()
                        .filter(step -> step.path("state").asString().equals("FAILED"))
                        .toList();
        assertThat(failed).hasSize(1);
        assertThat(failed.getFirst().path("part").asString()).isEqualTo("auth");
        assertThat(failed.getFirst().path("error").asString()).isEqualTo("IllegalStateException");

        doNothing().when(auth).erase(any(), any(), any(), anyBoolean());
        assertThat(post("admin", learner, "/retry", null).status()).isEqualTo(200);
        clock.run();
        await().atMost(Duration.ofSeconds(30)).until(() -> status().equals("DONE"));
    }

    @Test
    void refusesWhoMayNotAndWhoCannotBeDeleted() {
        signUp("reviewer", "CONTENT_REVIEWER");
        String second = signUp("second", "ADMIN");
        for (String user : List.of("learner", "reviewer"))
            for (String step : List.of("", "/cancel", "/retry"))
                assertThat(post(user, learner, step, step.isEmpty() ? ORDER : CODE).status())
                        .isEqualTo(403);
        assertThat(post("admin", signUp("admin"), "", ORDER).error()).isEqualTo("OWN_ACCOUNT");
        assertThat(post("admin", second, "", ORDER).error()).isEqualTo("TARGET_IS_ADMIN");
        assertThat(post("admin", UUID.randomUUID().toString(), "", ORDER).status()).isEqualTo(404);
        verify(auth, never()).administer(any());
        when(auth.administer(any())).thenReturn(AdminOutcome.EMAIL_MISMATCH);
        assertThat(post("admin", learner, "", ORDER).error()).isEqualTo("EMAIL_MISMATCH");
        when(auth.administer(any())).thenReturn(AdminOutcome.INVALID_CODE);
        assertThat(post("admin", learner, "", ORDER).error()).isEqualTo("INVALID_CODE");
        assertThat(account()).isEqualTo("ACTIVE");
        assertThat(progress().data().isObject()).isFalse();
    }

    @Test
    void previewSaysWhatThereIsAndChangesNothing() {
        var fixtures = new ErasureFixtures(jdbc);
        var person = ErasureFixtures.Person.of("previewperson");
        fixtures.own(person);
        var before = fixtures.rows();
        var reply =
                api.send("GET", "/admin/users/" + person.id() + "/erasure/preview", "admin", null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        assertThat(
                        reply.data()
                                .path("items")
                                .valueStream()
                                .map(item -> item.path("name").asString()))
                .contains("attempts", "tests", "posts");
        assertThat(reply.data().path("orders").asInt()).isPositive();
        assertThat(fixtures.rows()).isEqualTo(before);
    }

    @Test
    void afterARestoreWhoeverWasDeletedIsDeletedAgain() {
        String waiting = signUp("waiting");
        var order = ORDER.replace("learner@", "waiting@");
        assertThat(post("admin", waiting, "", order).status()).isEqualTo(200);
        when(storage.erasures()).thenReturn(List.of(UUID.fromString(learner), UUID.randomUUID()));

        var done = erasures.afterRestore();
        assertThat(done.again()).isEqualTo(1);
        assertThat(done.takenBack()).containsExactly(UUID.fromString(waiting));
        assertThat(account()).isEqualTo("SUSPENDED");
        // Running it twice orders nothing twice.
        erasures.afterRestore();
        clock.run();
        await().atMost(Duration.ofSeconds(30)).until(() -> status().equals("DONE"));
        // No second letter.
        verify(auth).erase(any(), eq("learner"), any(), eq(true));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT status FROM identity.app_user WHERE id = ?::uuid",
                                String.class,
                                waiting))
                .isEqualTo("SUSPENDED");
    }
}
