package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient.Reply;
import com.bandup.common.exception.ApiException;
import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.billing.api.dto.FeatureAccess;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

class FreeAiTest extends BillingTestBase {
    static final String WRITING = BillingApi.WRITING_GRADING;
    static final String TRIAL = BillingApi.SPEAKING_TRIAL;

    @Autowired BillingApi billing;

    String hold(UUID user, String feature) {
        try {
            billing.hold(UUID.randomUUID(), user, feature);
            return "";
        } catch (ApiException e) {
            return e.code().name();
        }
    }

    Reply claim(String user) {
        return api.send("POST", "/billing/free-ai", user, null);
    }

    void usedToday(String feature, int used) {
        jdbc.update(
                "INSERT INTO billing.free_ai_day (day, feature_code, used_count)"
                        + " VALUES ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, ?, ?)",
                feature,
                used);
    }

    @Test
    void freeUsersClaimWithALinkedGoogleAccount() {
        var id = signUp("learner");
        assertThat(feature(mine("learner"), WRITING).path("status").asString())
                .isEqualTo("CLAIM_REQUIRED");
        assertThat(hold(id, WRITING)).isEqualTo("FREE_AI_NOT_CLAIMED");

        var refused = claim("learner");
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.error()).isEqualTo("GOOGLE_REQUIRED");

        when(auth.googleAccount("learner")).thenReturn("hash-1");
        for (int i = 0; i < 2; i++) {
            var claimed = claim("learner");
            assertThat(claimed.status()).isEqualTo(200);
            assertThat(feature(claimed.data(), WRITING).path("status").asString())
                    .isEqualTo("AVAILABLE");
        }
        assertThat(hold(id, WRITING)).isEmpty();
        assertThat(claim(null).status()).isEqualTo(401);
    }

    @Test
    void oneGoogleAccountServesOneUser() throws Exception {
        var users = List.of("a", "b", "c", "d");
        for (String user : users) {
            signUp(user);
            when(auth.googleAccount(user)).thenReturn("shared");
        }
        var results =
                together(
                        4,
                        i -> {
                            var reply = claim(users.get(i));
                            return reply.status() + reply.error();
                        });
        assertThat(Collections.frequency(results, "200")).isEqualTo(1);
        assertThat(Collections.frequency(results, "409FREE_AI_TAKEN")).isEqualTo(3);
    }

    @Test
    void anUnreachableAuthServiceClaimsNothing() {
        signUp("learner");
        when(auth.googleAccount("learner")).thenThrow(new IllegalStateException());
        var reply = claim("learner");
        assertThat(reply.status()).isEqualTo(503);
        assertThat(reply.error()).isEqualTo("AUTH_UNAVAILABLE");
        assertThat(count("free_ai_claim")).isZero();
    }

    @Test
    void allFreeUsersShareADailyLimit() throws Exception {
        usedToday(WRITING, 19);
        usedToday(TRIAL, 30);
        usedToday(BillingApi.TEST_IMPORT, 3);
        var users = Stream.generate(UUID::randomUUID).limit(8).toList();
        users.forEach(this::claimFreeAi);
        var results = together(8, i -> hold(users.get(i), WRITING));
        assertThat(Collections.frequency(results, "")).isEqualTo(1);
        assertThat(Collections.frequency(results, "FREE_AI_SOLD_OUT")).isEqualTo(7);
        assertThat(hold(users.getFirst(), TRIAL)).isEqualTo("FREE_AI_SOLD_OUT");
        assertThat(hold(users.getFirst(), BillingApi.TEST_IMPORT)).isEqualTo("FREE_AI_SOLD_OUT");
        assertThat(users.stream().mapToInt(user -> billing.access(user, WRITING).used()).sum())
                .as("nobody loses a use of their own")
                .isEqualTo(1);
    }

    @Test
    void aReleasedUseStillCountsForTheDay() {
        var user = UUID.randomUUID();
        claimFreeAi(user);
        var request = UUID.randomUUID();
        billing.hold(request, user, WRITING);
        billing.release(request);
        assertThat(billing.access(user, WRITING).used()).isZero();
        assertThat(count("free_ai_day WHERE used_count = 1")).isEqualTo(1);
    }

    @Test
    void theSpeakingTrialNeverRenews() {
        var user = UUID.randomUUID();
        claimFreeAi(user);
        assertThat(hold(user, TRIAL)).isEmpty();
        assertThat(hold(user, TRIAL)).isEmpty();
        assertThat(count("feature_usage WHERE period_start = 'epoch' AND used_count = 2"))
                .isEqualTo(1);
        assertThat(hold(user, TRIAL)).isEqualTo("QUOTA_EXCEEDED");
        var access = billing.access(user, TRIAL);
        assertThat(access.status()).isEqualTo(FeatureAccess.EXHAUSTED);
        assertThat(access.resetsAt()).isNull();
    }

    @Test
    void paidPlansSkipTheClaimAndTheDailyLimit() {
        usedToday(WRITING, 20);
        var user = UUID.randomUUID();
        subscribe(user, "PRO_LITE", "now()", "now() + interval '1 month'");
        assertThat(hold(user, WRITING)).isEmpty();
        assertThat(count("free_ai_day WHERE used_count = 20")).isEqualTo(1);
    }
}
