package com.bandup.modules.engagement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.Mockito.when;

import com.bandup.modules.engagement.enumType.ActivitySource;
import com.bandup.modules.engagement.job.RewardBackfillJob;
import com.bandup.modules.engagement.service.ActivityService;
import com.bandup.modules.engagement.service.ActivityService.Piece;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;

/** What studying earns in billing. */
class RewardTest extends HabitTestBase {
    static final LocalDate TODAY = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));

    @Autowired ActivityService activities;
    @Autowired RewardBackfillJob backfill;

    @BeforeEach
    void clearUses() {
        for (String table : List.of("feature_hold", "bonus_use", "free_ai_claim", "subscription"))
            jdbc.update("DELETE FROM billing." + table);
    }

    /** Every day up to yesterday. */
    void studiedBefore(int days) {
        for (int ago = days; ago >= 1; ago--) studied(TODAY.minusDays(ago), 10, 10);
    }

    void studyNow() {
        activities.record(
                ActivitySource.WORDS,
                UUID.randomUUID(),
                learner,
                List.of(new Piece(Instant.now(), 6000, 1, UUID.randomUUID().toString(), 1)));
    }

    List<String> earned(String feature) {
        return jdbc.queryForList(
                "SELECT source FROM billing.bonus_use WHERE feature_code = ? AND user_id = ?"
                        + " ORDER BY source",
                String.class,
                feature,
                learner);
    }

    List<String> passes() {
        return earned("SPEAKING_FAST_PASS");
    }

    @Test
    void threeDaysInARowEarnAPassOnce() {
        studiedBefore(1);
        studyNow();
        assertThat(passes()).isEmpty();
        studied(TODAY.minusDays(2), 10, 10);
        studyNow();
        studyNow();
        assertThat(passes()).containsExactly("STREAK:" + TODAY.minusDays(2) + ":3");
    }

    @Test
    void aLongStreakEarnsTheLatestMilestoneOnly() {
        studiedBefore(10);
        studyNow();
        assertThat(passes()).containsExactly("STREAK:" + TODAY.minusDays(10) + ":9");
    }

    @Test
    void manyEventsAtOnceEarnOnePass() throws Exception {
        studiedBefore(2);
        Callable<Void> study =
                () -> {
                    studyNow();
                    return null;
                };
        try (var pool = Executors.newFixedThreadPool(8)) {
            var all = pool.invokeAll(IntStream.range(0, 8).mapToObj(i -> study).toList());
            for (var one : all) one.get();
        }
        assertThat(passes()).hasSize(1);
    }

    // Speaking trials

    private static final String BADGE = "BADGE:STREAK_7";

    private void claim() {
        jdbc.update(
                "INSERT INTO billing.free_ai_claim (user_id, google_hash, created_at)"
                        + " VALUES (?, 'hash', now()) ON CONFLICT DO NOTHING",
                learner);
    }

    private List<String> trials() {
        return earned("AI_SPEAKING_TRIAL");
    }

    private int told() {
        return habitRows("notification WHERE type = 'SPEAKING_EARNED'");
    }

    private JsonNode goal() {
        return api.send("GET", "/achievements", "learner", null).data().path("nextSpeaking");
    }

    @Test
    void theFirstWeekEarnsATrialOnceAndSaysSo() {
        claim();
        studiedBefore(5);
        studyNow();
        assertThat(trials()).isEmpty();
        assertThat(goal().toString())
                .isEqualTo("{\"kind\":\"STREAK\",\"progress\":6,\"target\":7}");
        studied(TODAY.minusDays(6), 10, 10);
        studyNow();
        studyNow();
        assertThat(trials()).containsExactly(BADGE);
        assertThat(told()).isOne();
        var news = api.send("GET", "/notifications", "learner", null).data().get(0);
        assertThat(news.path("type").asString()).isEqualTo("SPEAKING_EARNED");
    }

    @Test
    void anotherWeekInARowEarnsOneMore() {
        claim();
        studiedBefore(13);
        studyNow();
        assertThat(trials()).containsExactly(BADGE, "STREAK:" + TODAY.minusDays(13) + ":14");
        assertThat(told()).isEqualTo(2);
    }

    @Test
    void manyEventsAtOnceEarnOneTrial() throws Exception {
        claim();
        studiedBefore(6);
        Callable<Void> study =
                () -> {
                    studyNow();
                    return null;
                };
        try (var pool = Executors.newFixedThreadPool(8)) {
            var all = pool.invokeAll(IntStream.range(0, 8).mapToObj(i -> study).toList());
            for (var one : all) one.get();
        }
        assertThat(trials()).containsExactly(BADGE);
        assertThat(told()).isOne();
    }

    @Test
    void whoLinksGoogleLaterGetsWhatWasReachedBefore() {
        studiedBefore(6);
        studyNow();
        assertThat(trials()).isEmpty();
        assertThat(goal().isNull()).isTrue();
        when(auth.googleAccount("learner")).thenReturn("hash-of-learner");
        assertThat(api.send("POST", "/billing/free-ai", "learner", null).status()).isEqualTo(200);
        await().atMost(Duration.ofSeconds(10))
                .untilAsserted(() -> assertThat(trials()).containsExactly(BADGE));
    }

    @Test
    void learnersFromBeforeGetTheirsOnce() {
        studiedBefore(6);
        studyNow();
        claim();
        backfill.run();
        backfill.run();
        assertThat(trials()).containsExactly(BADGE);
        assertThat(told()).isOne();
    }
}
