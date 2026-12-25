package com.bandup.modules.engagement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.engagement.enumType.ActivitySource;
import com.bandup.modules.engagement.enumType.Badge;
import com.bandup.modules.engagement.policy.StreakPolicy;
import com.bandup.modules.engagement.service.ActivityService;
import com.bandup.modules.engagement.service.ActivityService.Piece;
import com.bandup.modules.practice.event.SentencePracticedEvent;
import com.bandup.modules.vocabulary.event.WordsReviewedEvent;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

import tools.jackson.databind.JsonNode;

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

class AchievementTest extends HabitTestBase {
    static final String PATH = "/achievements";
    static final String XP =
            "SELECT activity_date || ' ' || xp FROM engagement.daily_activity ORDER BY activity_date";
    static final LocalDate TODAY = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
    static final String NOON = "2026-03-04T05:00:00Z";

    @Autowired ActivityService activities;
    @Autowired ApplicationEventPublisher events;
    @Autowired TransactionTemplate transaction;

    @BeforeEach
    void forgetEventsOfOtherTests() {
        jdbc.update("DELETE FROM platform.event_publication");
    }

    /** One answer for each card. */
    void cards(UUID id, String at, String... cards) {
        activities.record(
                ActivitySource.WORDS,
                id,
                learner,
                List.of(cards).stream()
                        .map(card -> new Piece(Instant.parse(at), 6000, 1, card, 1))
                        .toList());
    }

    /** Different cards, from one number up to but not including another. */
    void cards(String at, int from, int to) {
        cards(
                UUID.randomUUID(),
                at,
                IntStream.range(from, to).mapToObj(i -> "card" + i).toArray(String[]::new));
    }

    void test(String at, String test, int xp) {
        activities.record(
                ActivitySource.ATTEMPT,
                UUID.randomUUID(),
                learner,
                List.of(new Piece(Instant.parse(at), 1_200_000, 1, test, xp)));
    }

    List<String> xp() {
        return jdbc.queryForList(XP, String.class);
    }

    List<String> badges() {
        return jdbc.queryForList("SELECT code FROM engagement.badge ORDER BY code", String.class);
    }

    int total() {
        return jdbc.queryForObject("SELECT xp FROM engagement.xp_total", Integer.class);
    }

    JsonNode achievements(String user) {
        return api.send("GET", PATH, user, null).data();
    }

    JsonNode badge(JsonNode achievements, Badge code) {
        for (var badge : achievements.path("badges"))
            if (badge.path("code").asString().equals(code.name())) return badge;
        throw new AssertionError(code + " is missing");
    }

    void atOnce(List<Runnable> calls) throws Exception {
        try (var pool = Executors.newFixedThreadPool(8)) {
            var all =
                    calls.stream()
                            .map(call ->
                                    (Callable<Void>)
                                            () -> {
                                                call.run();
                                                return null;
                                            })
                            .toList();
            for (var result : pool.invokeAll(all)) result.get();
        }
    }

    @Test
    void aCardCountsOnceADay() {
        cards(UUID.randomUUID(), NOON, "a", "b", "a");
        cards(UUID.randomUUID(), NOON, "a", "c");
        cards(UUID.randomUUID(), "2026-03-05T05:00:00Z", "a");
        assertThat(xp()).containsExactly("2026-03-04 3", "2026-03-05 1");
        assertThat(total()).isEqualTo(4);
        assertThat(badge(achievements("learner"), Badge.WORDS_50).path("progress").asInt())
                .isEqualTo(3);
    }

    @Test
    void theSameTestAgainKeepsTheBetterResult() {
        test(NOON, "one", 30);
        test(NOON, "one", 12);
        test(NOON, "one", 45);
        test(NOON, "two", 3);
        assertThat(xp()).containsExactly("2026-03-04 48");
    }

    @Test
    void repeatsLateArrivalAndAnyOrderGiveTheSame() {
        List<Runnable> all = new ArrayList<>();
        for (int day = 1; day <= 6; day++) {
            var id = UUID.randomUUID();
            String at = "2026-03-0" + day + "T05:00:00Z";
            int from = day * 5;
            var some =
                    IntStream.range(from, from + 10)
                            .mapToObj(i -> "card" + i)
                            .toArray(String[]::new);
            for (int copy = 0; copy < 3; copy++) all.add(() -> cards(id, at, some));
            for (int score : new int[] {150, 60}) all.add(() -> test(at, "one", score));
            if (day % 2 == 0) all.add(() -> test(at, "two", 90));
        }
        all.forEach(Runnable::run);
        var days = xp();
        var badges = badges();
        assertThat(days)
                .containsExactly(
                        "2026-03-01 160",
                        "2026-03-02 200",
                        "2026-03-03 160",
                        "2026-03-04 200",
                        "2026-03-05 160",
                        "2026-03-06 200");
        assertThat(badges).containsExactly("STREAK_3", "TESTS_1", "XP_500");
        for (String table : List.of("activity", "daily_activity", "xp_item", "xp_total", "badge"))
            jdbc.update("DELETE FROM engagement." + table);
        Collections.shuffle(all);
        all.forEach(Runnable::run);
        assertThat(xp()).isEqualTo(days);
        assertThat(badges()).isEqualTo(badges);
        assertThat(total()).isEqualTo(1080);
    }

    /** The examples of the design. */
    @Test
    void aMinuteOfStudyingGivesNoMoreThanTen() {
        timed("2026-03-04T05:00:00Z", ActivitySource.ATTEMPT, 2400, 105);
        timed("2026-03-05T05:00:00Z", ActivitySource.ATTEMPT, 30, 105);
        timed("2026-03-05T06:00:00Z", ActivitySource.ATTEMPT, 30, 120);
        for (int card = 0; card < 100; card++) {
            timed("2026-03-06T05:00:00Z", ActivitySource.WORDS, 10, 1);
            timed("2026-03-07T05:00:00Z", ActivitySource.WORDS, 5, 1);
        }
        assertThat(xp())
                .containsExactly(
                        "2026-03-04 105", "2026-03-05 10", "2026-03-06 100", "2026-03-07 84");
    }

    @Test
    void sentencesWithinOneMinuteCountForThatMinute() {
        for (int i = 0; i < 50; i++) {
            timed("2026-03-04T05:00:00Z", ActivitySource.SENTENCE, 20, 2);
            timed("2026-03-04T05:00:59Z", ActivitySource.SENTENCE, 20, 2);
        }
        assertThat(xp()).containsExactly("2026-03-04 10");
        assertThat(habitRows("daily_activity WHERE minutes = 1")).isEqualTo(1);
        timed("2026-03-04T05:01:00Z", ActivitySource.SENTENCE, 20, 2);
        assertThat(xp()).containsExactly("2026-03-04 14");
    }

    void timed(String at, ActivitySource source, int seconds, int xp) {
        activities.record(
                source,
                UUID.randomUUID(),
                learner,
                List.of(
                        new Piece(
                                Instant.parse(at),
                                seconds * 1000L,
                                1,
                                UUID.randomUUID().toString(),
                                xp)));
    }

    @Test
    void eventsAtTheSameTimeStopAtTheMostOfADay() throws Exception {
        cards(NOON, 0, 195);
        atOnce(
                IntStream.range(0, 16)
                        .mapToObj(i -> (Runnable) () -> cards(NOON, 195 + i * 3, 198 + i * 3))
                        .toList());
        assertThat(xp()).containsExactly("2026-03-04 200");
        assertThat(total()).isEqualTo(200);
        assertThat(habitRows("xp_item")).isEqualTo(195 + 48);
    }

    /** Neither day alone is enough, and no later event comes to notice it. */
    @Test
    void eventsOfTwoDaysAtTheSameTimeMissNoBadge() throws Exception {
        for (int round = 0; round < 10; round++) {
            clearHabits();
            atOnce(List.of(() -> cards(NOON, 0, 25), () -> cards("2026-03-05T05:00:00Z", 25, 50)));
            assertThat(badges()).as("round " + round).containsExactly("WORDS_50");
        }
    }

    @Test
    void midnightOfTheLearnerSplitsAndANewTimeZoneAddsNothing() {
        var id = UUID.randomUUID();
        cards(id, "2026-03-04T16:59:59Z", "a");
        var late = UUID.randomUUID();
        cards(late, "2026-03-04T17:00:00Z", "a");
        assertThat(xp()).containsExactly("2026-03-04 1", "2026-03-05 1");
        moveTo("America/New_York");
        cards(id, "2026-03-04T16:59:59Z", "a");
        cards(late, "2026-03-04T17:00:00Z", "a");
        assertThat(xp()).containsExactly("2026-03-04 1", "2026-03-05 1");
        // The card already counted on the day this is in New York.
        cards(UUID.randomUUID(), "2026-03-04T17:00:00Z", "a");
        assertThat(total()).isEqualTo(2);
    }

    @Test
    void aBadgeStaysWhenTheNumbersShrink() {
        cards(Instant.now().toString(), 0, 50);
        var earned = badge(achievements("learner"), Badge.WORDS_50);
        assertThat(earned.path("earnedOn").asString()).isEqualTo(TODAY.toString());
        assertThat(badge(achievements("learner"), Badge.WORDS_200).path("earnedOn").isNull())
                .isTrue();
        jdbc.update("UPDATE engagement.badge SET earned_on = '2026-01-02'");
        jdbc.update("DELETE FROM engagement.xp_item");
        cards(Instant.now().toString(), 0, 1);
        var kept = badge(achievements("learner"), Badge.WORDS_50);
        assertThat(kept.path("earnedOn").asString()).isEqualTo("2026-01-02");
        assertThat(kept.path("progress").asInt()).isEqualTo(1);
    }

    @Test
    void showsTheBestOfTheLearner() {
        // Two equal days and weeks: the first one counts.
        test("2026-03-04T05:00:00Z", "one", 120);
        test("2026-03-08T16:00:00Z", "one", 30);
        test("2026-03-09T05:00:00Z", "one", 120);
        test("2026-03-11T05:00:00Z", "one", 30);
        cards(Instant.now().toString(), 0, 7);
        var mine = achievements("learner");
        assertThat(mine.path("xpToday").asInt()).isEqualTo(7);
        assertThat(mine.path("xpThisWeek").asInt()).isEqualTo(7);
        assertThat(mine.path("xpTotal").asInt()).isEqualTo(307);
        assertThat(mine.path("rules").path("dayMax").asInt()).isEqualTo(200);
        var records = mine.path("records");
        assertThat(records.path("dayXp").toString())
                .isEqualTo("{\"value\":120,\"date\":\"2026-03-04\"}");
        assertThat(records.path("weekXp").toString())
                .isEqualTo("{\"value\":150,\"date\":\"2026-03-02\"}");
        assertThat(records.path("dayMinutes").toString())
                .isEqualTo("{\"value\":20,\"date\":\"2026-03-04\"}");
        assertThat(records.path("streak").asInt()).isEqualTo(3);
        assertThat(StreakPolicy.monday(TODAY)).isAfter(LocalDate.of(2026, 3, 11));
    }

    @Test
    void aBrokenStreakStartsOverOnTheWayToTheNextBadge() {
        for (int back = 30; back < 35; back++) studied(TODAY.minusDays(back), 5, 20);
        cards(Instant.now().toString(), 0, 1);
        var mine = achievements("learner");
        assertThat(mine.path("records").path("streak").asInt()).isEqualTo(5);
        assertThat(badge(mine, Badge.STREAK_3).path("earnedOn").isNull()).isFalse();
        assertThat(badge(mine, Badge.STREAK_7).path("progress").asInt()).isEqualTo(1);
    }

    @Test
    void isEmptyForANewLearnerAndClosedToOthers() {
        cards(NOON, 0, 60);
        var other = achievements("stranger");
        assertThat(other.path("xpTotal").asInt()).isZero();
        for (String name : List.of("dayXp", "weekXp", "dayMinutes", "streak"))
            assertThat(other.path("records").path(name).isNull()).as(name).isTrue();
        assertThat(other.path("badges")).hasSize(Badge.values().length);
        other.path("badges")
                .forEach(badge -> {
                    assertThat(badge.path("earnedOn").isNull()).isTrue();
                    assertThat(badge.path("progress").asInt()).isZero();
                });
        assertThat(api.send("GET", PATH, null, null).status()).isEqualTo(401);
    }

    @Test
    void everyKindOfStudyingArrives() {
        var now = Instant.now();
        var card = UUID.randomUUID();
        var clip = UUID.randomUUID();
        for (String direction : List.of("EN_VI", "VI_EN"))
            publish(
                    new WordsReviewedEvent(
                            UUID.randomUUID(),
                            learner,
                            List.of(
                                    new WordsReviewedEvent.Answer(
                                            UUID.randomUUID(),
                                            card,
                                            direction,
                                            "CHOICE",
                                            false,
                                            null,
                                            now))));
        for (String mode : List.of("DICTATION", "DICTATION", "SHADOWING"))
            publish(
                    new SentencePracticedEvent(
                            UUID.randomUUID(), learner, clip, 1, mode, null, now));
        var test = published(vstep(TestKind.PART, Skill.READING));
        for (int time = 0; time < 2; time++) {
            var attempt = started("learner", test, "");
            var answers = JSON.createObjectNode();
            answers.putArray("answers").add(picks(questions(attempt).getFirst(), "A"));
            String path = ATTEMPTS + "/" + id(attempt);
            api.send("PUT", path + "/answers", "learner", answers.toString());
            assertThat(api.send("POST", path + "/submit", "learner", null).status()).isEqualTo(200);
        }
        await().untilAsserted(() -> assertThat(habitRows("activity")).isEqualTo(7));
        assertThat(
                        jdbc.queryForList(
                                "SELECT source || ' ' || xp FROM engagement.xp_item ORDER BY source",
                                String.class))
                .containsExactly("ATTEMPT 3", "SENTENCE 2", "SENTENCE 2", "WORDS 1");
        assertThat(total()).isEqualTo(8);
        assertThat(badges()).containsExactly("TESTS_1");
    }

    void publish(Object event) {
        transaction.executeWithoutResult(status -> events.publishEvent(event));
    }
}
