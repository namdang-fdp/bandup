package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient;
import com.bandup.FastJobPolling;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.payment.PayOsServer;
import com.bandup.modules.billing.event.PlanEndingEvent;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.event.TransactionalEventListener;

import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.IntFunction;

/** One application and one database for all billing tests; every test starts without customers. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({BillingTestBase.Listening.class, FastJobPolling.class})
abstract class BillingTestBase {
    /** Gets the events the way another module does: after commit. Here, so there is one context. */
    @TestConfiguration(proxyBeanMethods = false)
    static class Listening {
        @Bean
        Heard heard() {
            return new Heard();
        }
    }

    static class Heard {
        final List<PlanEndingEvent> all = new CopyOnWriteArrayList<>();

        // A method, as Spring hands the test a proxy.
        List<PlanEndingEvent> all() {
            return all;
        }

        @TransactionalEventListener
        void on(PlanEndingEvent event) {
            all.add(event);
        }
    }

    static final PayOsServer PAYOS = new PayOsServer();

    @Value("${local.server.port}")
    int port;

    @MockitoBean BetterAuthAdapter auth;
    @Autowired JdbcTemplate jdbc;
    ApiClient api;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "billing");
        registry.add("bandup.payos.client-id", () -> "client");
        registry.add("bandup.payos.api-key", () -> "api-secret");
        registry.add("bandup.payos.checksum-key", () -> PayOsServer.KEY);
        registry.add("bandup.payos.base-url", PAYOS::url);
        // Tests start the job themselves.
        registry.add("bandup.billing.reconcile-interval", () -> "P1D");
        registry.add("bandup.billing.plan-notice-interval", () -> "P1D");
    }

    /** Cookies look like "name", "name.nomfa" or "name.old"; the name is the Better Auth id. */
    @BeforeEach
    void reset() {
        PAYOS.reset();
        for (String table :
                List.of(
                        "feature_hold",
                        "bonus_use",
                        "feature_usage",
                        "free_ai_claim",
                        "free_ai_day",
                        "plan_notice",
                        "subscription",
                        "payment_webhook_event",
                        "payment_order")) jdbc.update("DELETE FROM billing." + table);
        jdbc.update("DELETE FROM identity.user_role");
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
    }

    UUID signUp(String user, String... roles) {
        var id =
                UUID.fromString(
                        api.send("GET", "/auth/me", user, null).data().path("id").asString());
        for (String role : roles)
            jdbc.update(
                    "INSERT INTO identity.user_role (user_id, role_id, granted_at)"
                            + " SELECT ?, id, now() FROM identity.role WHERE code = ?",
                    id,
                    role);
        return id;
    }

    JsonNode mine(String user) {
        var reply = api.send("GET", "/billing/me", user, null);
        assertThat(reply.status()).isEqualTo(200);
        return reply.data();
    }

    static JsonNode feature(JsonNode plan, String code) {
        for (var feature : plan.path("features"))
            if (feature.path("feature").asString().equals(code)) return feature;
        throw new AssertionError(code + " is missing in " + plan);
    }

    /** Times are SQL expressions, for example "now() - interval '1 day'". */
    void subscribe(UUID user, String plan, String startsAt, String endsAt) {
        jdbc.update(
                "INSERT INTO billing.subscription (id, user_id, plan_id, status, source, starts_at, ends_at, created_at, updated_at)"
                        + " SELECT gen_random_uuid(), ?, id, 'ACTIVE', 'PAYMENT', "
                        + startsAt
                        + ", "
                        + endsAt
                        + ", now(), now() FROM billing.plan WHERE code = ?",
                user,
                plan);
    }

    /** An order for one month at today's price, created now and valid for 15 minutes. */
    UUID order(UUID user, String plan, String status) {
        var id = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO billing.payment_order (id, user_id, plan_id, provider, order_code, amount_vnd, status, expires_at, created_at, updated_at)"
                        + " SELECT ?, ?, id, 'PAYOS', ?, price_vnd, ?, now() + interval '15 minutes', now(), now() FROM billing.plan WHERE code = ?",
                id,
                user,
                ThreadLocalRandom.current().nextLong(1L << 53),
                status,
                plan);
        return id;
    }

    long code(UUID order) {
        return jdbc.queryForObject(
                "SELECT order_code FROM billing.payment_order WHERE id = ?", Long.class, order);
    }

    String status(UUID order) {
        return jdbc.queryForObject(
                "SELECT status FROM billing.payment_order WHERE id = ?", String.class, order);
    }

    /** Months between start and end of the only running plan. */
    int months(UUID user) {
        return jdbc.queryForObject(
                "SELECT round(extract(epoch FROM ends_at - starts_at) / 2629800) FROM billing.subscription WHERE user_id = ? AND status = 'ACTIVE'",
                Integer.class,
                user);
    }

    void use(UUID user, String feature, int times) {
        jdbc.update(
                "INSERT INTO billing.feature_usage (id, user_id, feature_code, period_start, used_count, updated_at)"
                        + " SELECT gen_random_uuid(), user_id, ?, starts_at, ?, now() FROM billing.subscription WHERE user_id = ? AND status = 'ACTIVE'",
                feature,
                times,
                user);
    }

    /** What the free allowance needs besides the free plan. */
    void claimFreeAi(UUID user) {
        jdbc.update(
                "INSERT INTO billing.free_ai_claim (user_id, google_hash, created_at) VALUES (?, ?, now())",
                user,
                "hash-of-" + user);
    }

    int count(String fromAndWhere, Object... args) {
        return jdbc.queryForObject(
                "SELECT count(*) FROM billing." + fromAndWhere, Integer.class, args);
    }

    /** Runs all calls at once and returns their results in order. */
    static <T> List<T> together(int calls, IntFunction<T> call) throws Exception {
        List<Callable<T>> tasks = new ArrayList<>();
        for (int i = 0; i < calls; i++) {
            int index = i;
            tasks.add(() -> call.apply(index));
        }
        List<T> results = new ArrayList<>();
        try (var pool = Executors.newFixedThreadPool(calls)) {
            for (var result : pool.invokeAll(tasks)) results.add(result.get());
        }
        return results;
    }
}
