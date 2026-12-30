package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.billing.api.dto.FeatureAccess;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.UUID;

class BonusTest extends BillingTestBase {
    private static final String WRITING = BillingApi.WRITING_GRADING;

    private static final String TRIAL = BillingApi.SPEAKING_TRIAL;

    @Autowired BillingApi billing;
    UUID learner;

    @BeforeEach
    void people() {
        signUp("admin", "ADMIN");
        learner = signUp("learner");
    }

    private String give(String json) {
        var reply = api.send("POST", uses(), "admin", json);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data().get(0).path("id").asString();
    }

    private String uses() {
        return "/admin/billing/users/" + learner + "/uses";
    }

    private static String gift(String feature, int uses) {
        return "{\"feature\":\"" + feature + "\",\"uses\":" + uses + "}";
    }

    private UUID hold(String feature) {
        var id = UUID.randomUUID();
        billing.hold(id, learner, feature);
        return id;
    }

    private int usedOfGifts() {
        return jdbc.queryForObject(
                "SELECT coalesce(sum(used_count), 0) FROM billing.bonus_use", Integer.class);
    }

    @Test
    void openWhatThePlanDoesNotHaveWithoutAnyClaim() {
        assertThat(billing.access(learner, BillingApi.SPEAKING_LIVE).status())
                .isEqualTo(FeatureAccess.LOCKED);
        give(gift(BillingApi.SPEAKING_LIVE, 1));
        var access = billing.access(learner, BillingApi.SPEAKING_LIVE);
        assertThat(access.status()).isEqualTo(FeatureAccess.AVAILABLE);
        assertThat(access.bonus()).isOne();
        assertThat(feature(mine("learner"), BillingApi.SPEAKING_LIVE).path("bonus").asInt())
                .isOne();
        hold(BillingApi.SPEAKING_LIVE);
        assertThatThrownBy(() -> hold(BillingApi.SPEAKING_LIVE))
                .hasMessageContaining("does not include");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM billing.feature_hold", int.class))
                .as("a refusal leaves nothing behind")
                .isOne();
    }

    @Test
    void goAfterThePlanAndBackWhereTheyCameFrom() {
        subscribe(learner, "PRO", "now() - interval '1 day'", "now() + interval '20 days'");
        int quota = billing.access(learner, WRITING).quota();
        use(learner, WRITING, quota - 1);
        give(gift(WRITING, 2));

        var ofThePlan = hold(WRITING);
        assertThat(usedOfGifts()).isZero();
        var gift = hold(WRITING);
        assertThat(usedOfGifts()).isOne();
        assertThat(billing.access(learner, WRITING).used()).isEqualTo(quota);

        billing.release(gift);
        billing.release(gift);
        assertThat(usedOfGifts()).isZero();
        assertThat(billing.access(learner, WRITING).used()).isEqualTo(quota);
        billing.release(ofThePlan);
        assertThat(billing.access(learner, WRITING).used()).isEqualTo(quota - 1);
    }

    @Test
    void stepInWhenTodaysFreeUsesAreGoneAndGiveThePlanItsUseBack() {
        claimFreeAi(learner);
        jdbc.update(
                "INSERT INTO billing.free_ai_day (day, feature_code, used_count)"
                        + " VALUES ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, ?, 100000)",
                WRITING);
        assertThatThrownBy(() -> hold(WRITING)).hasMessageContaining("tomorrow");
        give(gift(WRITING, 1));
        hold(WRITING);
        assertThat(usedOfGifts()).isOne();
        assertThat(billing.access(learner, WRITING).used()).isZero();
    }

    @Test
    void endByTimeAndCanBeTakenBack() {
        String first = give(gift(WRITING, 5));
        jdbc.update("UPDATE billing.bonus_use SET ends_at = now() - interval '1 second'");
        assertThatThrownBy(() -> hold(WRITING)).hasMessageContaining("Claim");
        jdbc.update("UPDATE billing.bonus_use SET ends_at = NULL");
        var held = hold(WRITING);
        var left = api.send("DELETE", uses() + "/" + first, "admin", null).data().get(0);
        assertThat(left.path("granted").asInt()).isOne();
        assertThatThrownBy(() -> hold(WRITING)).hasMessageContaining("Claim");
        billing.commit(held);
        assertThat(api.send("DELETE", uses() + "/" + UUID.randomUUID(), "admin", null).status())
                .isEqualTo(404);
    }

    @Test
    void onlyAdministratorsGiveAndTheHistoryKeepsIt() {
        give(gift(WRITING, 3));
        assertThat(
                        jdbc.queryForList(
                                "SELECT detail FROM control.admin_action WHERE target_id = ?",
                                String.class,
                                learner))
                .containsExactly(WRITING + " × 3");
        for (String bad :
                new String[] {gift("AI_SPEAKING_TRIAL", 1), gift(WRITING, 0), gift(WRITING, 1001)})
            assertThat(api.send("POST", uses(), "admin", bad).status()).isEqualTo(400);
        for (String[] call :
                new String[][] {
                    {"GET", uses()}, {"POST", uses()}, {"GET", "/admin/billing/money"}
                }) {
            assertThat(api.send(call[0], call[1], null, null).status()).isEqualTo(401);
            assertThat(api.send(call[0], call[1], "learner", null).status()).isIn(400, 403);
        }
    }

    // Earned

    private boolean pass(String source) {
        return billing.grant(learner, BillingApi.SPEAKING_FAST_PASS, 1, source);
    }

    @Test
    void areEarnedOnceForEachMilestone() {
        assertThat(pass("STREAK:2026-12-29:3")).isTrue();
        assertThat(pass("STREAK:2026-12-29:3")).isFalse();
        assertThat(billing.access(learner, BillingApi.SPEAKING_FAST_PASS).bonus()).isOne();
        var other = signUp("binh");
        assertThat(billing.grant(other, BillingApi.SPEAKING_FAST_PASS, 1, "STREAK:2026-12-29:3"))
                .isTrue();
    }

    @Test
    void aLearnerKeepsNoMoreThanThreeEarnedPasses() {
        for (int day = 3; day <= 9; day += 3) assertThat(pass("STREAK:x:" + day)).isTrue();
        assertThat(pass("STREAK:x:12")).isFalse();
        var held = hold(BillingApi.SPEAKING_FAST_PASS);
        assertThat(pass("STREAK:x:12")).as("one was used").isTrue();
        billing.release(held);
        assertThat(billing.access(learner, BillingApi.SPEAKING_FAST_PASS).bonus()).isEqualTo(4);
    }

    private boolean trial(String source) {
        return billing.grant(learner, TRIAL, 1, source);
    }

    /** The two of the free plan. */
    private void usedPlan() {
        use(learner, TRIAL, 2);
    }

    private int today() {
        return jdbc.queryForObject(
                "SELECT coalesce(sum(used_count), 0) FROM billing.free_ai_day WHERE feature_code = ?",
                Integer.class,
                TRIAL);
    }

    @Test
    void trialsAreOnlyEarnedOnTheFreePlanWithAGoogleAccount() {
        assertThat(billing.mayEarn(learner, TRIAL, "BADGE:XP_500")).isFalse();
        assertThat(trial("BADGE:XP_500")).isFalse();
        claimFreeAi(learner);
        subscribe(learner, "PRO", "now() - interval '1 day'", "now() + interval '20 days'");
        assertThat(trial("BADGE:XP_500")).isFalse();
        jdbc.update("DELETE FROM billing.subscription");
        assertThat(billing.mayEarn(learner, TRIAL, "BADGE:XP_500")).isTrue();
        assertThat(trial("BADGE:XP_500")).isTrue();
        assertThat(billing.mayEarn(learner, TRIAL, "BADGE:XP_500")).isFalse();
        assertThat(trial("BADGE:XP_500")).isFalse();
        assertThat(billing.access(learner, TRIAL).bonus()).isOne();
    }

    @Test
    void streaksEarnTwoTrialsAMonthAndBadgesDoNotCount() {
        claimFreeAi(learner);
        assertThat(trial("BADGE:STREAK_7")).isTrue();
        assertThat(trial("STREAK:x:14")).isTrue();
        assertThat(trial("STREAK:x:21")).isTrue();
        assertThat(trial("STREAK:x:28")).isFalse();
        assertThat(trial("BADGE:TESTS_10")).isTrue();
        // The last second of the month before, in Vietnam.
        jdbc.update(
                "UPDATE billing.bonus_use SET created_at = date_trunc('month', now(), 'Asia/Ho_Chi_Minh')"
                        + " - interval '1 second' WHERE source = 'STREAK:x:14'");
        assertThat(trial("STREAK:x:28")).isTrue();
        assertThat(trial("STREAK:x:35")).isFalse();
    }

    @Test
    void anEarnedTrialCountsForTheDayAndOneOfAnAdministratorDoesNot() {
        claimFreeAi(learner);
        usedPlan();
        trial("BADGE:XP_500");
        var held = hold(TRIAL);
        assertThat(today()).isOne();
        billing.release(held);
        assertThat(today()).as("as for uses of the plan").isOne();
        jdbc.update("UPDATE billing.free_ai_day SET used_count = 30");

        assertThatThrownBy(() -> hold(TRIAL)).hasMessageContaining("tomorrow");
        assertThat(usedOfGifts()).as("nothing is lost").isZero();
        jdbc.update(
                "INSERT INTO billing.bonus_use (id, user_id, feature_code, granted_count, used_count, granted_by, created_at, updated_at)"
                        + " VALUES (gen_random_uuid(), ?, ?, 1, 0, gen_random_uuid(), now(), now())",
                learner,
                TRIAL);
        hold(TRIAL);
        assertThat(usedOfGifts()).isOne();
        assertThat(today()).isEqualTo(30);
    }

    @Test
    void theThirtyFirstOfADayIsRefused() {
        claimFreeAi(learner);
        jdbc.update(
                "INSERT INTO billing.free_ai_day (day, feature_code, used_count)"
                        + " VALUES ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, ?, 29)",
                TRIAL);
        hold(TRIAL);
        assertThatThrownBy(() -> hold(TRIAL)).hasMessageContaining("tomorrow");
        assertThat(billing.access(learner, TRIAL).used()).isOne();
    }

    @Test
    void passesOfThePlanAreNotCountedAsEarned() {
        subscribe(learner, "PRO_MAX", "now() - interval '1 day'", "now() + interval '20 days'");
        assertThat(billing.access(learner, BillingApi.SPEAKING_FAST_PASS).quota()).isEqualTo(4);
        assertThat(pass("STREAK:x:3")).isTrue();
        hold(BillingApi.SPEAKING_FAST_PASS);
        assertThat(usedOfGifts()).as("the plan goes first").isZero();
    }
}
