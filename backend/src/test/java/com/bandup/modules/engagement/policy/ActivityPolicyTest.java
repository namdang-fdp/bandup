package com.bandup.modules.engagement.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.api.dto.AttemptReport;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;

class ActivityPolicyTest {
    static AttemptReport attempt(Duration taken, AttemptReport.Section... sections) {
        var start = Instant.parse("2026-03-04T13:00:00Z");
        return new AttemptReport(
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                "VSTEP",
                "PRACTICE",
                start,
                start.plus(taken),
                List.of(sections),
                List.of());
    }

    static AttemptReport.Section section(String skill, int questions, int answered) {
        return new AttemptReport.Section(
                UUID.randomUUID(),
                skill,
                skill + "_1",
                IntStream.range(0, questions)
                        .mapToObj(i ->
                                new AttemptReport.Question(
                                        UUID.randomUUID(), i < answered, null, null))
                        .toList());
    }

    @Test
    void anAnswerNeverTakesLongerThanAnAnswerCan() {
        assertThat(ActivityPolicy.word(4_200)).isEqualTo(4_200);
        assertThat(ActivityPolicy.word(null)).isEqualTo(10_000);
        assertThat(ActivityPolicy.word(Integer.MAX_VALUE)).isEqualTo(60_000);
        assertThat(ActivityPolicy.word(-1)).isZero();
        assertThat(ActivityPolicy.sentence(null)).isEqualTo(20_000);
        assertThat(ActivityPolicy.sentence(Integer.MAX_VALUE)).isEqualTo(180_000);
    }

    @Test
    void anAttemptLeftOpenCountsForItsAnswersOnly() {
        var reading = section("READING", 10, 3);
        assertThat(ActivityPolicy.attemptSeconds(attempt(Duration.ofMinutes(4), reading)))
                .isEqualTo(4 * 60);
        assertThat(ActivityPolicy.attemptSeconds(attempt(Duration.ofDays(3), reading)))
                .isEqualTo(6 * 60);
        assertThat(
                        ActivityPolicy.attemptSeconds(
                                attempt(
                                        Duration.ofDays(3),
                                        reading,
                                        section("WRITING", 2, 1),
                                        section("SPEAKING", 3, 1))))
                .isEqualTo((6 + 40 + 5) * 60);
        assertThat(ActivityPolicy.answered(attempt(Duration.ZERO, section("READING", 3, 0))))
                .isZero();
    }
}
