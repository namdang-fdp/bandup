package com.bandup.modules.engagement.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.api.dto.AttemptReport;
import com.bandup.modules.practice.api.dto.AttemptReport.Question;
import com.bandup.modules.practice.api.dto.AttemptReport.Section;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;

class XpPolicyTest {
    static Section section(String skill, int answered, int empty) {
        return new Section(
                UUID.randomUUID(),
                skill,
                "1",
                IntStream.range(0, answered + empty)
                        .mapToObj(i -> new Question(UUID.randomUUID(), i < answered, false, null))
                        .toList());
    }

    static int xp(Section... sections) {
        return XpPolicy.attempt(
                new AttemptReport(
                        UUID.randomUUID(),
                        UUID.randomUUID(),
                        UUID.randomUUID(),
                        "VSTEP",
                        "PRACTICE",
                        Instant.EPOCH,
                        Instant.EPOCH,
                        List.of(sections),
                        List.of()));
    }

    @Test
    void onlyGivenAnswersCountAndEachSkillHasItsWorth() {
        assertThat(xp(section("READING", 0, 10))).isZero();
        assertThat(xp(section("READING", 4, 6), section("LISTENING", 1, 0))).isEqualTo(15);
        assertThat(xp(section("WRITING", 1, 1), section("SPEAKING", 2, 0))).isEqualTo(60);
    }
}
