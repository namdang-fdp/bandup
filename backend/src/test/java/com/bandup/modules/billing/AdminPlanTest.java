package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

class AdminPlanTest extends BillingTestBase {
    static final String LIFETIME = "{\"planCode\":\"PRO_LIFETIME\"}";

    UUID learner;
    String user;

    @BeforeEach
    void people() {
        signUp("admin", "ADMIN");
        learner = signUp("learner");
        user = "/admin/billing/users/" + learner;
    }

    @Test
    void onlyFullAdminsPass() {
        signUp("reviewer", "CONTENT_REVIEWER");
        for (String[] call :
                new String[][] {
                    {"GET", user, null},
                    {"PUT", user + "/plan", LIFETIME},
                    {"DELETE", user + "/plan", null}
                }) {
            assertThat(api.send(call[0], call[1], null, call[2]).status()).isEqualTo(401);
            for (String caller : List.of("learner", "reviewer", "admin.nomfa", "admin.old"))
                assertThat(api.send(call[0], call[1], caller, call[2]).status())
                        .as(call[0] + " " + caller)
                        .isEqualTo(403);
        }
        assertThat(count("subscription")).isZero();
    }

    @Test
    void anAdminTurnsTheLifetimePlanOnAndOff() {
        for (int i = 0; i < 2; i++) {
            var granted = api.send("PUT", user + "/plan", "admin", LIFETIME);
            assertThat(granted.status()).isEqualTo(200);
            assertThat(granted.data().path("planCode").asString()).isEqualTo("PRO_LIFETIME");
        }
        assertThat(count("subscription WHERE source = 'MANUAL_GRANT'")).isEqualTo(1);
        var plan = mine("learner");
        assertThat(plan.path("planCode").asString()).isEqualTo("PRO_LIFETIME");
        assertThat(plan.path("endsAt").isNull()).isTrue();
        assertThat(feature(plan, "AI_SPEAKING_LIVE").path("quota").asInt()).isEqualTo(40);
        assertThat(api.send("GET", user, "admin", null).data()).isEqualTo(plan);

        for (int i = 0; i < 2; i++) {
            var revoked = api.send("DELETE", user + "/plan", "admin", null);
            assertThat(revoked.status()).isEqualTo(200);
            assertThat(revoked.data().path("planCode").asString()).isEqualTo("FREE");
        }
        assertThat(count("subscription WHERE status = 'CANCELLED'")).isEqualTo(1);
    }

    @Test
    void aMonthlyPlanIsGrantedUntilADate() {
        subscribe(learner, "PRO_LITE", "now()", "now() + interval '1 month'");
        String until = Instant.now().plus(Duration.ofDays(90)).toString();
        var granted =
                api.send(
                        "PUT",
                        user + "/plan",
                        "admin",
                        "{\"planCode\":\"PRO\",\"endsAt\":\"" + until + "\"}");
        assertThat(granted.data().path("planCode").asString()).isEqualTo("PRO");
        assertThat(Instant.parse(granted.data().path("endsAt").asString()))
                .isBetween(Instant.parse(until).minusMillis(1), Instant.parse(until));
        assertThat(count("subscription WHERE status = 'CANCELLED'")).isEqualTo(1);
    }

    @Test
    void unclearGrantsAreRejected() {
        String future = "\"endsAt\":\"" + Instant.now().plus(Duration.ofDays(9)) + "\"";
        for (String body :
                List.of(
                        "{}",
                        "{\"planCode\":\"PRO\"}",
                        "{\"planCode\":\"PRO\",\"endsAt\":\"2020-01-01T00:00:00Z\"}",
                        "{\"planCode\":\"PRO_LIFETIME\"," + future + "}",
                        "{\"planCode\":\"FREE\"," + future + "}",
                        "{\"planCode\":\"FREE\"}",
                        "{\"planCode\":\"GOLD\"," + future + "}"))
            assertThat(api.send("PUT", user + "/plan", "admin", body).status())
                    .as(body)
                    .isEqualTo(400);
        assertThat(count("subscription")).isZero();
    }

    @Test
    void readsThePlansOfSeveralUsers() {
        var bought = signUp("bought");
        var ended = signUp("ended");
        subscribe(bought, "PRO", "now()", "now() + interval '1 month'");
        subscribe(ended, "PRO", "now() - interval '2 months'", "now() - interval '1 month'");
        String path = "/admin/billing/plans?userIds=";
        var plans = api.send("GET", path + bought + "&userIds=" + ended, "admin", null).data();
        assertThat(plans.size()).isEqualTo(2);
        for (var plan : plans) {
            boolean pro = plan.path("userId").asString().equals(bought.toString());
            assertThat(plan.path("planCode").asString()).isEqualTo(pro ? "PRO" : "FREE");
            assertThat(plan.path("endsAt").isNull()).isEqualTo(!pro);
        }
        assertThat(api.send("GET", path + bought, "bought", null).status()).isEqualTo(403);
        assertThat(api.send("GET", path, "admin", null).status()).isEqualTo(400);
    }
}
