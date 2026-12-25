package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.common.exception.ApiException;
import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.billing.api.dto.FeatureAccess;
import com.bandup.modules.billing.job.HoldSweepJob;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.Collections;
import java.util.UUID;

class BillingApiTest extends BillingTestBase {
    static final String WRITING = BillingApi.WRITING_GRADING;

    @Autowired BillingApi billing;
    @Autowired HoldSweepJob sweep;
    UUID user;

    @BeforeEach
    void buy() {
        user = UUID.randomUUID();
        subscribe(user, "PRO", "now() - interval '5 days'", "now() + interval '20 days'");
    }

    /** "" when the hold succeeded, else the error code. */
    String hold(UUID request, UUID user, String feature) {
        try {
            billing.hold(request, user, feature);
            return "";
        } catch (ApiException e) {
            return e.code().name();
        }
    }

    int used() {
        return billing.access(user, WRITING).used();
    }

    @Test
    void onlyOneOfManyRequestsGetsTheLastUse() throws Exception {
        // The counter row does not exist yet in the first round.
        jdbc.update("UPDATE billing.plan_feature SET quota = 1 WHERE quota = 35");
        try {
            for (int round = 0; round < 5; round++) {
                jdbc.update("DELETE FROM billing.feature_usage");
                var results = together(8, i -> hold(UUID.randomUUID(), user, WRITING));
                assertThat(Collections.frequency(results, "")).isEqualTo(1);
                assertThat(Collections.frequency(results, "QUOTA_EXCEEDED")).isEqualTo(7);
                assertThat(used()).isEqualTo(1);
                assertThat(count("feature_hold")).isEqualTo(round + 1);
            }
            var access = billing.access(user, WRITING);
            assertThat(access.status()).isEqualTo(FeatureAccess.EXHAUSTED);
            assertThatThrownBy(() -> billing.hold(UUID.randomUUID(), user, WRITING))
                    .isInstanceOfSatisfying(
                            ApiException.class,
                            e ->
                                    assertThat(e.details().toString())
                                            .contains(access.resetsAt().toString()));
        } finally {
            jdbc.update(
                    "UPDATE billing.plan_feature SET quota = 35 WHERE quota = 1 AND quota_period = 'MONTH' AND feature_code = 'AI_WRITING_GRADING'");
        }
    }

    @Test
    void repeatingARequestTakesOneUse() throws Exception {
        var request = UUID.randomUUID();
        assertThat(together(8, i -> hold(request, user, WRITING))).containsOnly("");
        assertThat(used()).isEqualTo(1);
        billing.commit(request);
        assertThat(hold(request, user, WRITING)).isEmpty();
        assertThat(used()).isEqualTo(1);
    }

    @Test
    void releaseGivesBackOnceAndNeverAfterCommit() {
        var failed = UUID.randomUUID();
        billing.hold(failed, user, WRITING);
        billing.release(failed);
        billing.release(failed);
        assertThat(used()).isZero();
        billing.commit(failed);
        assertThat(used()).as("a result after a release is a gift").isZero();

        var done = UUID.randomUUID();
        billing.hold(done, user, WRITING);
        billing.commit(done);
        billing.commit(done);
        billing.release(done);
        assertThat(used()).isEqualTo(1);
    }

    @Test
    void releaseReturnsToThePeriodThatWasCharged() {
        var request = UUID.randomUUID();
        billing.hold(request, user, WRITING);
        jdbc.update("UPDATE billing.subscription SET starts_at = now() - interval '1 day'");
        billing.hold(UUID.randomUUID(), user, WRITING);
        billing.release(request);
        assertThat(used()).isEqualTo(1);
        assertThat(count("feature_usage WHERE used_count = 0")).isEqualTo(1);
    }

    @Test
    void aHeldUseOutlivesThePlan() {
        var request = UUID.randomUUID();
        billing.hold(request, user, WRITING);
        jdbc.update("UPDATE billing.subscription SET ends_at = now()");
        assertThat(hold(request, user, WRITING)).isEmpty();
        billing.commit(request);
        assertThat(count("feature_hold WHERE status = 'COMMITTED'")).isEqualTo(1);
    }

    @Test
    void misusedRequestIdsAreBugs() {
        var request = UUID.randomUUID();
        billing.hold(request, user, WRITING);
        assertThatThrownBy(() -> billing.hold(request, UUID.randomUUID(), WRITING))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> billing.hold(request, user, BillingApi.SPEAKING_LIVE))
                .isInstanceOf(IllegalStateException.class);
        billing.release(request);
        assertThatThrownBy(() -> billing.hold(request, user, WRITING))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> billing.commit(UUID.randomUUID()))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> billing.release(UUID.randomUUID()))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void aFeatureOutsideThePlanIsLocked() {
        assertThat(hold(UUID.randomUUID(), user, BillingApi.SPEAKING_TRIAL))
                .isEqualTo("FEATURE_LOCKED");
        assertThat(billing.access(user, BillingApi.SPEAKING_TRIAL).status())
                .isEqualTo(FeatureAccess.LOCKED);
    }

    @Test
    void hangingHoldsComeBackAfterTwoDays() {
        for (int hours : new int[] {49, 47}) {
            var request = UUID.randomUUID();
            billing.hold(request, user, WRITING);
            jdbc.update(
                    "UPDATE billing.feature_hold SET created_at = now() - ? * interval '1 hour' WHERE request_id = ?",
                    hours,
                    request);
        }
        sweep.release();
        assertThat(used()).isEqualTo(1);
        assertThat(count("feature_hold WHERE status = 'RELEASED'")).isEqualTo(1);
    }
}
