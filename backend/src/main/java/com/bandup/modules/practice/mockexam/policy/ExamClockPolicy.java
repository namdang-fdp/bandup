package com.bandup.modules.practice.mockexam.policy;

import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * How long each part of an exam takes. Sources are in the BAND-53 spec. The speaking room keeps its
 * own time.
 */
public final class ExamClockPolicy {
    /** The parts on paper, in the order both exams have them. */
    public static final List<Skill> PAPERS = List.of(Skill.LISTENING, Skill.READING, Skill.WRITING);

    public static final Duration BREAK = Duration.ofSeconds(60);

    /** How long after the end the last answers may still arrive, together with the hand-in. */
    public static final Duration GRACE = Duration.ofSeconds(5);

    /** From handing in the papers to the last moment for the speaking part. */
    public static final Duration SPEAKING_WINDOW = Duration.ofHours(24);

    private ExamClockPolicy() {}

    public static Duration time(ExamCode exam, Skill skill) {
        return switch (skill) {
            // IELTS on a computer: about 30 minutes of recordings, then 2 minutes to check.
            case LISTENING -> Duration.ofMinutes(exam == ExamCode.VSTEP ? 40 : 32);
            case READING, WRITING -> Duration.ofMinutes(60);
            case SPEAKING -> Duration.ofMinutes(exam == ExamCode.VSTEP ? 12 : 14);
        };
    }

    public static Optional<Skill> after(Skill skill) {
        return PAPERS.stream().skip(PAPERS.indexOf(skill) + 1L).findFirst();
    }

    /** Nothing can arrive any more. */
    public static boolean over(Instant deadline, Instant now) {
        return now.isAfter(deadline.plus(GRACE));
    }
}
