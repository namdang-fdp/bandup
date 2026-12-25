package com.bandup.modules.engagement.policy;

import com.bandup.modules.engagement.entity.Activity;
import com.bandup.modules.practice.api.dto.AttemptReport;

import java.time.Duration;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Turns what a learner did into seconds, so that leaving a page open is not studying. Words and
 * sentences stay in milliseconds, as many of them are summed before they become seconds.
 */
public final class ActivityPolicy {
    private static final int WORD_UNKNOWN = 10;
    private static final int WORD_MAX = 60;
    private static final int SENTENCE_UNKNOWN = 20;
    private static final int SENTENCE_MAX = 180;

    private ActivityPolicy() {}

    public static int word(Integer durationMs) {
        return known(durationMs, WORD_UNKNOWN, WORD_MAX);
    }

    public static int sentence(Integer durationMs) {
        return known(durationMs, SENTENCE_UNKNOWN, SENTENCE_MAX);
    }

    private static int known(Integer durationMs, int unknown, int max) {
        return durationMs == null ? unknown * 1000 : Math.clamp(durationMs, 0, max * 1000);
    }

    /** All of one day. Sentences sent within one minute count for no more than that minute. */
    public static int seconds(List<Activity> day) {
        int others =
                day.stream()
                        .filter(one -> one.getStudiedAt() == null)
                        .mapToInt(Activity::getSeconds)
                        .sum();
        var byMinute =
                day.stream()
                        .filter(one -> one.getStudiedAt() != null)
                        .collect(
                                Collectors.groupingBy(
                                        one -> one.getStudiedAt().truncatedTo(ChronoUnit.MINUTES),
                                        Collectors.summingInt(Activity::getSeconds)));
        return others + byMinute.values().stream().mapToInt(seconds -> Math.min(60, seconds)).sum();
    }

    /** How many questions have an answer. */
    public static int answered(AttemptReport attempt) {
        return (int)
                attempt.sections().stream()
                        .flatMap(section -> section.questions().stream())
                        .filter(AttemptReport.Question::answered)
                        .count();
    }

    /** From start to end, but no longer than the given answers can take. */
    public static int attemptSeconds(AttemptReport attempt) {
        long most =
                attempt.sections().stream()
                        .mapToLong(section ->
                                minutesPerAnswer(section.skill())
                                        * 60
                                        * section.questions().stream()
                                                .filter(AttemptReport.Question::answered)
                                                .count())
                        .sum();
        long taken = Duration.between(attempt.startedAt(), attempt.submittedAt()).toSeconds();
        return (int) Math.clamp(taken, 0, most);
    }

    private static long minutesPerAnswer(String skill) {
        return switch (skill) {
            case "WRITING" -> 40;
            case "SPEAKING" -> 5;
            default -> 2;
        };
    }
}
