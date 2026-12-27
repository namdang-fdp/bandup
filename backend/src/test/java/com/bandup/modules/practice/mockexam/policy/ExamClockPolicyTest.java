package com.bandup.modules.practice.mockexam.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.Instant;

class ExamClockPolicyTest {
    @ParameterizedTest
    @CsvSource({
        "VSTEP, LISTENING, 40",
        "VSTEP, READING, 60",
        "VSTEP, WRITING, 60",
        "VSTEP, SPEAKING, 12",
        "IELTS, LISTENING, 32",
        "IELTS, READING, 60",
        "IELTS, WRITING, 60",
        "IELTS, SPEAKING, 14"
    })
    void hasTheTimesOfTheRealExams(ExamCode exam, Skill skill, long minutes) {
        assertThat(ExamClockPolicy.time(exam, skill).toMinutes()).isEqualTo(minutes);
    }

    @Test
    void goesThroughThePapersInOrder() {
        assertThat(ExamClockPolicy.after(Skill.LISTENING)).contains(Skill.READING);
        assertThat(ExamClockPolicy.after(Skill.READING)).contains(Skill.WRITING);
        assertThat(ExamClockPolicy.after(Skill.WRITING)).isEmpty();
    }

    @Test
    void waitsFiveSecondsForWhatIsOnItsWay() {
        var end = Instant.parse("2026-12-27T08:00:00Z");
        assertThat(ExamClockPolicy.over(end, end.plusSeconds(5))).isFalse();
        assertThat(ExamClockPolicy.over(end, end.plusSeconds(5).plusNanos(1000))).isTrue();
    }
}
