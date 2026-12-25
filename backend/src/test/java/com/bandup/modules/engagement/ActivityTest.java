package com.bandup.modules.engagement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.engagement.enumType.ActivitySource;
import com.bandup.modules.engagement.service.ActivityService;
import com.bandup.modules.engagement.service.ActivityService.Piece;
import com.bandup.modules.practice.event.SentencePracticedEvent;
import com.bandup.modules.vocabulary.event.WordsReviewedEvent;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;

class ActivityTest extends HabitTestBase {
    static final String DAYS =
            "SELECT activity_date || ' ' || minutes || ' ' || reviews_done || ' ' || exercises_done"
                    + " FROM engagement.daily_activity ORDER BY activity_date";
    static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    @Autowired ActivityService activities;
    @Autowired ApplicationEventPublisher events;
    @Autowired TransactionTemplate transaction;

    /** Tests that publish the same event twice may leave one behind. */
    @BeforeEach
    void forgetEventsOfOtherTests() {
        jdbc.update("DELETE FROM platform.event_publication");
    }

    void words(UUID id, String... minutesAt) {
        activities.record(
                ActivitySource.WORDS,
                id,
                learner,
                IntStream.range(0, minutesAt.length)
                        .mapToObj(i ->
                                new Piece(Instant.parse(minutesAt[i]), 60_000, 1, "card" + i, 1))
                        .toList());
    }

    List<String> days() {
        return jdbc.queryForList(DAYS, String.class);
    }

    void publish(Object event) {
        transaction.executeWithoutResult(status -> events.publishEvent(event));
    }

    @Test
    void midnightOfTheLearnerSplitsOneEvent() {
        words(UUID.randomUUID(), "2026-03-04T16:59:59Z", "2026-03-04T17:00:00Z");
        assertThat(days()).containsExactly("2026-03-04 1 1 0", "2026-03-05 1 1 0");
    }

    @Test
    void repeatsAndAnyOrderGiveTheSameDays() {
        List<Runnable> all = new ArrayList<>();
        for (int day = 1; day <= 6; day++) {
            var id = UUID.randomUUID();
            String at = "2026-03-0" + day + "T05:00:00Z";
            for (int copy = 0; copy < 3; copy++) all.add(() -> words(id, at, at));
        }
        all.forEach(Runnable::run);
        var expected = days();
        assertThat(expected).hasSize(6).first().isEqualTo("2026-03-01 2 2 0");
        Collections.shuffle(all);
        all.forEach(Runnable::run);
        assertThat(days()).isEqualTo(expected);
        jdbc.update("DELETE FROM engagement.activity");
        jdbc.update("DELETE FROM engagement.daily_activity");
        all.forEach(Runnable::run);
        assertThat(days()).isEqualTo(expected);
    }

    @Test
    void eventsAtTheSameTimeLoseNothing() throws Exception {
        var repeated = UUID.randomUUID();
        var calls =
                IntStream.range(0, 16)
                        .mapToObj(i ->
                                (Callable<Void>)
                                        () -> {
                                            words(
                                                    i < 8 ? repeated : UUID.randomUUID(),
                                                    "2026-03-05T05:00:00Z",
                                                    "2026-03-04T05:00:00Z");
                                            return null;
                                        })
                        .toList();
        try (var pool = Executors.newFixedThreadPool(8)) {
            for (var result : pool.invokeAll(calls)) result.get();
        }
        assertThat(days()).containsExactly("2026-03-04 9 9 0", "2026-03-05 9 9 0");
    }

    @Test
    void aNewTimeZoneLeavesThePastAlone() {
        var id = UUID.randomUUID();
        words(id, "2026-03-04T17:30:00Z");
        moveTo("America/New_York");
        words(id, "2026-03-04T17:30:00Z");
        assertThat(days()).containsExactly("2026-03-05 1 1 0");
        words(UUID.randomUUID(), "2026-03-04T17:30:00Z");
        assertThat(days()).containsExactly("2026-03-04 1 1 0", "2026-03-05 1 1 0");
    }

    @Test
    void aClockAheadOfTimeCountsForToday() {
        words(UUID.randomUUID(), "2999-01-01T00:00:00Z");
        assertThat(habit("learner").path("minutesToday").asInt()).isEqualTo(1);
    }

    @Test
    void theGoalOfADayStaysWithIt() {
        save("learner", 10, false, "20:00");
        var yesterday = Instant.now().minus(Duration.ofDays(1)).toString();
        words(UUID.randomUUID(), Collections.nCopies(10, yesterday).toArray(String[]::new));
        words(
                UUID.randomUUID(),
                Collections.nCopies(10, Instant.now().toString()).toArray(String[]::new));
        assertThat(habit("learner").path("goalMet").asBoolean()).isTrue();
        assertThat(save("learner", 20, false, "20:00").data().path("goalMet").asBoolean())
                .isFalse();
        assertThat(habitRows("daily_activity WHERE goal_met AND target_minutes = 10")).isEqualTo(1);
    }

    @Test
    void everyKindOfStudyingArrives() {
        var now = Instant.now();
        publish(
                new WordsReviewedEvent(
                        UUID.randomUUID(),
                        learner,
                        List.of(
                                new WordsReviewedEvent.Answer(
                                        UUID.randomUUID(),
                                        UUID.randomUUID(),
                                        "EN_VI",
                                        "CHOICE",
                                        false,
                                        90_000,
                                        now))));
        publish(
                new SentencePracticedEvent(
                        UUID.randomUUID(), learner, UUID.randomUUID(), 1, "DICTATION", null, now));
        var attempt = started("learner", published(vstep(TestKind.PART, Skill.READING)), "");
        String path = ATTEMPTS + "/" + id(attempt);
        jdbc.update("UPDATE practice.attempt SET started_at = now() - interval '9 hours'");
        var answers = JSON.createObjectNode();
        answers.putArray("answers").add(picks(questions(attempt).getFirst(), "A"));
        var saved = api.send("PUT", path + "/answers", "learner", answers.toString());
        assertThat(saved.status()).as(saved.body().toString()).isEqualTo(200);
        assertThat(api.send("POST", path + "/submit", "learner", null).status()).isEqualTo(200);

        await().untilAsserted(() -> assertThat(habitRows("activity")).isEqualTo(3));
        assertThat(
                        jdbc.queryForList(
                                "SELECT source || ' ' || seconds || ' ' || answers"
                                        + " FROM engagement.activity ORDER BY source",
                                String.class))
                .containsExactly("ATTEMPT 120 1", "SENTENCE 20 1", "WORDS 60 1");
        assertThat(days()).containsExactly(LocalDate.ofInstant(now, VIETNAM) + " 3 1 2");
    }

    @Test
    void anEmptyPaperIsNotStudying() {
        var attempt = started("learner", published(vstep(TestKind.PART, Skill.READING)), "");
        api.send("POST", ATTEMPTS + "/" + id(attempt) + "/submit", "learner", null);
        await().untilAsserted(() ->
                assertThat(
                                jdbc.queryForObject(
                                        "SELECT count(*) FROM platform.event_publication WHERE listener_id LIKE '%StudyListener%'",
                                        Integer.class))
                        .isZero());
        assertThat(habitRows("activity")).isZero();
    }
}
