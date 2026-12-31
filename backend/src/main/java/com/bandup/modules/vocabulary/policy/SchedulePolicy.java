package com.bandup.modules.vocabulary.policy;

import com.bandup.modules.vocabulary.entity.Schedule;
import com.bandup.modules.vocabulary.enumType.ReviewActivity;
import com.bandup.modules.vocabulary.enumType.ReviewRating;
import com.bandup.modules.vocabulary.enumType.ReviewStatus;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;

/**
 * Decides when a word comes back: right before it would be forgotten. The formulas and weights are
 * FSRS-6, rewritten from py-fsrs 6.3.4 (MIT License, Copyright (c) 2022 Open Spaced Repetition,
 * https://github.com/open-spaced-repetition/py-fsrs).
 *
 * <p>Every step rounds to what the database keeps, and nothing is random, so replaying a history
 * gives exactly the schedule that was reached one answer at a time.
 */
public final class SchedulePolicy {
    /** Raise it with any change below: stored schedules are then computed again. */
    public static final int VERSION = 1;

    private static final double[] W = {
        0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835,
        0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542
    };
    private static final double DECAY = -W[20];
    private static final double FACTOR = Math.pow(0.9, 1 / DECAY) - 1;
    private static final double MIN_STABILITY = 0.001;

    /** What numeric(10,4) holds is far more; nobody needs to remember for longer. */
    private static final double MAX_STABILITY = 36_500;

    private static final int MAX_DAYS = 365;

    /** Closer together than this is one sitting, which says little about memory. */
    private static final double SAME_SITTING = 0.5;

    private SchedulePolicy() {}

    /** The clock never runs back: an answer that arrives late counts as given at the last one. */
    public static Schedule next(
            Schedule before,
            ReviewActivity activity,
            boolean heard,
            ReviewRating rating,
            Instant answeredAt) {
        var at = notBeforeLast(before, answeredAt);
        // One in four guesses is right, and a word can be spelled by its sound alone. It proves
        // less, but does not make the word a hard one.
        boolean guessable =
                (activity == ReviewActivity.CHOICE || heard) && rating == ReviewRating.GOOD;
        double stability;
        double difficulty;
        if (before.stability() == null) {
            stability = W[guessable ? ReviewRating.HARD.ordinal() : rating.ordinal()];
            difficulty = clampDifficulty(startingDifficulty(rating));
        } else {
            double s = before.stability().doubleValue();
            double d = before.difficulty().doubleValue();
            double days = daysSince(before, at);
            stability =
                    days < SAME_SITTING
                            ? again(s, rating)
                            : rating == ReviewRating.AGAIN
                                    ? forgotten(s, d, recall(s, days))
                                    : remembered(s, d, recall(s, days), rating, guessable);
            difficulty = nextDifficulty(d, rating);
        }
        var state = ReviewPolicy.next(before.state(), rating);
        var kept = rounded(Math.clamp(stability, MIN_STABILITY, MAX_STABILITY));
        // A wrong answer stays due: the word has to be right once before it may rest.
        int rest = rating == ReviewRating.AGAIN ? 0 : interval(kept.doubleValue());
        return new Schedule(
                state,
                kept,
                rounded(difficulty),
                before.reps() + 1,
                before.lapses()
                        + (before.state() == ReviewStatus.REVIEW && state == ReviewStatus.RELEARNING
                                ? 1
                                : 0),
                at,
                at.plus(Duration.ofDays(rest)));
    }

    /** The chance that the word is still remembered then. Null before the first answer. */
    public static BigDecimal recallAt(Schedule schedule, Instant at) {
        if (schedule.stability() == null) return null;
        return rounded(
                recall(
                        schedule.stability().doubleValue(),
                        daysSince(schedule, notBeforeLast(schedule, at))));
    }

    /** Days until the word would come back after this answer. */
    public static int daysAfter(
            Schedule before, ReviewActivity activity, ReviewRating rating, Instant at) {
        var next = next(before, activity, false, rating, at);
        return (int) Duration.between(next.lastReviewedAt(), next.dueAt()).toDays();
    }

    private static Instant notBeforeLast(Schedule before, Instant at) {
        var last = before.lastReviewedAt();
        return last != null && last.isAfter(at) ? last : at;
    }

    private static double daysSince(Schedule before, Instant at) {
        return Duration.between(before.lastReviewedAt(), at).toMillis() / 86_400_000d;
    }

    private static double recall(double stability, double days) {
        return Math.pow(1 + FACTOR * days / stability, DECAY);
    }

    /** At 90% the interval is the stability itself. */
    private static int interval(double stability) {
        return (int) Math.clamp(Math.round(stability), 1, MAX_DAYS);
    }

    private static double startingDifficulty(ReviewRating rating) {
        return W[4] - Math.exp(W[5] * rating.ordinal()) + 1;
    }

    private static double nextDifficulty(double difficulty, ReviewRating rating) {
        double change = -W[6] * (rating.ordinal() - ReviewRating.GOOD.ordinal());
        double damped = difficulty + (10 - difficulty) * change / 9;
        return clampDifficulty(W[7] * startingDifficulty(ReviewRating.EASY) + (1 - W[7]) * damped);
    }

    private static double clampDifficulty(double difficulty) {
        return Math.clamp(difficulty, 1, 10);
    }

    private static double again(double stability, ReviewRating rating) {
        double change =
                Math.exp(W[17] * (rating.ordinal() - ReviewRating.GOOD.ordinal() + W[18]))
                        * Math.pow(stability, -W[19]);
        return stability * (rating == ReviewRating.AGAIN ? change : Math.max(change, 1));
    }

    private static double forgotten(double stability, double difficulty, double recall) {
        double left =
                W[11]
                        * Math.pow(difficulty, -W[12])
                        * (Math.pow(stability + 1, W[13]) - 1)
                        * Math.exp((1 - recall) * W[14]);
        return Math.min(left, stability / Math.exp(W[17] * W[18]));
    }

    private static double remembered(
            double stability,
            double difficulty,
            double recall,
            ReviewRating rating,
            boolean guessable) {
        double growth =
                Math.exp(W[8])
                        * (11 - difficulty)
                        * Math.pow(stability, -W[9])
                        * (Math.exp((1 - recall) * W[10]) - 1);
        if (guessable || rating == ReviewRating.HARD) growth *= W[15];
        if (rating == ReviewRating.EASY) growth *= W[16];
        return stability * (1 + growth);
    }

    private static BigDecimal rounded(double value) {
        return BigDecimal.valueOf(value).setScale(4, RoundingMode.HALF_UP);
    }
}
