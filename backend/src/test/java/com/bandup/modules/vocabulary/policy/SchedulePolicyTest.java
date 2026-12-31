package com.bandup.modules.vocabulary.policy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import com.bandup.modules.vocabulary.entity.Schedule;
import com.bandup.modules.vocabulary.enumType.ReviewActivity;
import com.bandup.modules.vocabulary.enumType.ReviewRating;
import com.bandup.modules.vocabulary.enumType.ReviewStatus;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.Duration;
import java.time.Instant;

class SchedulePolicyTest {
    private static final Instant START = Instant.parse("2026-01-01T00:00:00Z");
    private static final Schedule NEW = Schedule.startingAt(START);

    private static Schedule after(Schedule before, ReviewRating rating, Duration wait) {
        return after(before, ReviewActivity.TYPING, rating, wait);
    }

    private static Schedule after(
            Schedule before, ReviewActivity activity, ReviewRating rating, Duration wait) {
        return after(before, activity, false, rating, wait);
    }

    private static Schedule after(
            Schedule before,
            ReviewActivity activity,
            boolean heard,
            ReviewRating rating,
            Duration wait) {
        var last = before.lastReviewedAt() == null ? START : before.lastReviewedAt();
        return SchedulePolicy.next(before, activity, heard, rating, last.plus(wait));
    }

    private static long rest(Schedule schedule) {
        return Duration.between(schedule.lastReviewedAt(), schedule.dueAt()).toDays();
    }

    /**
     * Days waited, rating, stability, difficulty and interval, as py-fsrs 6.3.4 gives them without
     * learning steps and fuzz. A wrong answer has no interval here: the word stays due.
     */
    @ParameterizedTest
    @ValueSource(
            strings = {
                "0:GOOD:2.3065:2.1181:2 2:GOOD:10.9643:2.1112:11 11:GOOD:46.2802:2.1043:46 46:GOOD:162.8622:2.0975:163 163:AGAIN:4.7160:7.3877:0 1:GOOD:6.6932:7.3756:7",
                "0:AGAIN:0.2120:6.4133:0 0:GOOD:0.2467:6.4021:1 1:GOOD:2.0215:6.3909:2 3:HARD:5.5350:7.5894:6 5:EASY:18.8438:6.7691:19",
                "0:HARD:1.2931:5.1122:1 1:HARD:3.2494:6.7405:3 2:GOOD:7.5007:6.7289:8 9:AGAIN:1.2008:8.9101:0 0:AGAIN:0.4212:9.6270:0 0:GOOD:0.4685:9.6126:1 1:GOOD:1.1189:9.5982:1",
                "0:EASY:8.2956:1.0000:8 8:EASY:65.6242:1.0000:66 60:EASY:374.7650:1.0000:365 365:EASY:1757.2615:1.0000:365"
            })
    void agreesWithTheReference(String steps) {
        var schedule = NEW;
        for (var step : steps.split(" ")) {
            var part = step.split(":");
            schedule =
                    after(
                            schedule,
                            ReviewRating.valueOf(part[1]),
                            Duration.ofDays(Long.parseLong(part[0])));
            double stability = Double.parseDouble(part[2]);
            assertThat(schedule.stability().doubleValue())
                    .as(step)
                    .isCloseTo(stability, within(0.0002 + stability * 0.0005));
            assertThat(schedule.difficulty().doubleValue())
                    .as(step)
                    .isCloseTo(Double.parseDouble(part[3]), within(0.0005));
            assertThat(rest(schedule)).as(step).isEqualTo(Long.parseLong(part[4]));
        }
    }

    @Test
    void rightAnswersSpreadOutAndAWrongOneBringsTheWordBack() {
        var schedule = after(NEW, ReviewRating.GOOD, Duration.ZERO);
        long last = rest(schedule);
        for (int i = 0; i < 4; i++) {
            schedule = after(schedule, ReviewRating.GOOD, Duration.ofDays(last));
            assertThat(rest(schedule)).isGreaterThan(last);
            last = rest(schedule);
        }
        schedule = after(schedule, ReviewRating.AGAIN, Duration.ofDays(last));
        assertThat(schedule.dueAt()).isEqualTo(schedule.lastReviewedAt());
        assertThat(schedule.state()).isEqualTo(ReviewStatus.RELEARNING);
        assertThat(schedule.lapses()).isEqualTo(1);
        schedule = after(schedule, ReviewRating.GOOD, Duration.ofMinutes(5));
        assertThat(rest(schedule)).isBetween(1L, last / 4);
    }

    @Test
    void pickingTheAnswerProvesLessThanTypingIt() {
        var typed = after(NEW, ReviewRating.GOOD, Duration.ZERO);
        var picked = after(NEW, ReviewActivity.CHOICE, ReviewRating.GOOD, Duration.ZERO);
        for (int i = 0; i < 4; i++) {
            assertThat(picked.stability()).isLessThan(typed.stability());
            assertThat(picked.difficulty()).isEqualTo(typed.difficulty());
            typed = after(typed, ReviewRating.GOOD, Duration.ofDays(3));
            picked = after(picked, ReviewActivity.CHOICE, ReviewRating.GOOD, Duration.ofDays(3));
        }
    }

    /** Whoever hears a word and spells it right may still not know what it means. */
    @Test
    void writingWhatWasHeardCountsLikePickingTheAnswer() {
        var heard = NEW;
        var picked = NEW;
        for (int days : new int[] {0, 3, 0, 9}) {
            var wait = Duration.ofDays(days);
            heard = after(heard, ReviewActivity.TYPING, true, ReviewRating.GOOD, wait);
            picked = after(picked, ReviewActivity.CHOICE, ReviewRating.GOOD, wait);
            assertThat(heard).isEqualTo(picked);
        }
    }

    @Test
    void aSlipOrAMistakeWeighsTheSameWhenTheWordWasHeard() {
        var known = after(NEW, ReviewRating.GOOD, Duration.ZERO);
        var wait = Duration.ofDays(2);
        for (var rating : new ReviewRating[] {ReviewRating.HARD, ReviewRating.AGAIN})
            assertThat(after(known, ReviewActivity.TYPING, true, rating, wait))
                    .isEqualTo(after(known, rating, wait));
    }

    /** Studying one deck over and over on one evening must not push the words far away. */
    @Test
    void repeatingInOneSittingHardlyMatters() {
        var once = after(NEW, ReviewRating.GOOD, Duration.ZERO);
        var often = once;
        for (int i = 0; i < 20; i++) often = after(often, ReviewRating.GOOD, Duration.ofMinutes(5));
        assertThat(rest(often)).isEqualTo(rest(once));
        // The next evening, a little earlier than the day before.
        var next = after(once, ReviewRating.GOOD, Duration.ofHours(23));
        assertThat(rest(next)).isGreaterThan(rest(once));
    }

    @Test
    void theClockNeverRunsBack() {
        var today = after(NEW, ReviewRating.AGAIN, Duration.ofDays(2));
        var late =
                SchedulePolicy.next(today, ReviewActivity.TYPING, false, ReviewRating.GOOD, START);
        assertThat(late.lastReviewedAt()).isEqualTo(today.lastReviewedAt());
        assertThat(rest(late)).isEqualTo(1);
        assertThat(SchedulePolicy.recallAt(today, START)).isEqualByComparingTo("1");
    }

    @Test
    void predictsNinetyPercentWhenTheWordIsDue() {
        assertThat(SchedulePolicy.recallAt(NEW, START)).isNull();
        var schedule = after(NEW, ReviewRating.EASY, Duration.ZERO);
        assertThat(SchedulePolicy.recallAt(schedule, schedule.dueAt()).doubleValue())
                .isCloseTo(0.9, within(0.01));
    }
}
