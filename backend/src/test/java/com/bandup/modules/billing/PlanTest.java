package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

class PlanTest extends BillingTestBase {
    @Test
    void aNewUserHasTheFreePlan() {
        signUp("learner");
        var plan = mine("learner");
        assertThat(plan.path("planCode").asString()).isEqualTo("FREE");
        assertThat(plan.path("endsAt").isNull()).isTrue();
        var writing = feature(plan, "AI_WRITING_GRADING");
        assertThat(writing.path("quota").asInt()).isEqualTo(2);
        assertThat(writing.path("used").asInt()).isZero();
        assertThat(Instant.parse(writing.path("resetsAt").asString())).isAfter(Instant.now());
        var trial = feature(plan, "AI_SPEAKING_TRIAL");
        assertThat(trial.path("quota").asInt()).isEqualTo(1);
        assertThat(trial.path("resetsAt").isNull()).isTrue();
        assertThat(plan.path("features").size()).isEqualTo(3);
        assertThat(feature(plan, "AI_TEST_IMPORT").path("quota").asInt()).isEqualTo(1);
    }

    @Test
    void onlyPlansOnSaleAreListedCheapestFirst() {
        signUp("learner");
        List<String> plans = new ArrayList<>();
        for (var plan : api.send("GET", "/billing/plans", "learner", null).data())
            plans.add(
                    plan.path("code").asString()
                            + " "
                            + plan.path("priceVnd").asLong()
                            + " "
                            + feature(plan, "AI_WRITING_GRADING").path("quota").asInt()
                            + " "
                            + feature(plan, "AI_SPEAKING_LIVE").path("quota").asInt());
        assertThat(plans)
                .containsExactly("PRO_LITE 79000 20 5", "PRO 99000 35 7", "PRO_MAX 129000 60 10");
        jdbc.update("UPDATE billing.plan SET is_active = false");
        assertThat(api.send("GET", "/billing/plans", "learner", null).data().size()).isZero();
    }

    @Test
    void aPlanEndsWithoutAnyJob() {
        var id = signUp("learner");
        subscribe(id, "PRO", "now() - interval '10 days'", "now() + interval '1 second'");
        assertThat(mine("learner").path("planCode").asString()).isEqualTo("PRO");
        jdbc.update("UPDATE billing.subscription SET ends_at = now()");
        assertThat(mine("learner").path("planCode").asString()).isEqualTo("FREE");
        assertThat(count("subscription WHERE status = 'ACTIVE'")).isEqualTo(1);
    }

    @Test
    void usageCountsPerQuotaMonthOfThePlan() {
        var id = signUp("learner");
        subscribe(id, "PRO", "now() - interval '40 days'", "now() + interval '20 days'");
        jdbc.update(
                "INSERT INTO billing.feature_usage (id, user_id, feature_code, period_start, used_count, updated_at)"
                        + " SELECT gen_random_uuid(), user_id, 'AI_WRITING_GRADING', starts_at, 30, now() FROM billing.subscription");
        assertThat(feature(mine("learner"), "AI_WRITING_GRADING").path("used").asInt()).isZero();
        jdbc.update("UPDATE billing.subscription SET starts_at = now() - interval '5 days'");
        jdbc.update(
                "UPDATE billing.feature_usage SET period_start = (SELECT starts_at FROM billing.subscription), used_count = 35");
        var writing = feature(mine("learner"), "AI_WRITING_GRADING");
        assertThat(writing.path("used").asInt()).isEqualTo(35);
        assertThat(writing.path("status").asString()).isEqualTo("EXHAUSTED");
        assertThat(feature(mine("learner"), "AI_SPEAKING_LIVE").path("status").asString())
                .isEqualTo("AVAILABLE");
    }

    @Test
    void guestsSeeNothing() {
        for (String path : List.of("/billing/me", "/billing/orders"))
            assertThat(api.send("GET", path, null, null).status()).as(path).isEqualTo(401);
    }

    @Test
    void anyoneSeesWhatIsOnSaleAndAdministratorsSeeTheRest() {
        signUp("admin", "ADMIN");
        signUp("learner");
        assertThat(api.send("GET", "/billing/plans", null, null).data().size()).isEqualTo(3);
        jdbc.update("UPDATE billing.plan SET is_active = false");
        for (String visitor : new String[] {null, "learner", "admin.nomfa"})
            assertThat(api.send("GET", "/billing/plans", visitor, null).data().size()).isZero();
        var all = api.send("GET", "/billing/plans", "admin", null).data();
        assertThat(all.size()).isEqualTo(3);
        assertThat(all.at("/0/code").asString()).isEqualTo("PRO_LITE");
        assertThat(api.send("POST", "/billing/plans", null, null).status()).isNotEqualTo(200);
    }
}
