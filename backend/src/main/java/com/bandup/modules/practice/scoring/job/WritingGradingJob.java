package com.bandup.modules.practice.scoring.job;

import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.modules.practice.attempt.service.AttemptService;
import com.bandup.modules.practice.scoring.entity.WritingGrade;
import com.bandup.modules.practice.scoring.service.GradingService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.UUID;

/** Has one essay graded. No transaction is open while the AI service works. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class WritingGradingJob {
    public static final String KIND = "practice.writing-grading";

    /** The service gives up after 100 seconds and may need more to store its answer. */
    private static final Duration TIMEOUT = Duration.ofSeconds(130);

    GradingService gradings;
    AttemptService attempts;
    AiServiceAdapter ai;

    /**
     * AiUnavailableException leaves this method, so JobRunr tries again, for about 20 minutes.
     * After that {@link GradingTimeoutJob} gives up.
     */
    @Job(name = "Grade writing %0", retries = 6)
    public void run(UUID gradingId) {
        var work = gradings.prepare(gradingId).orElse(null);
        if (work == null) return;
        AiServiceAdapter.Answer<WritingGrade> answer;
        try {
            answer =
                    ai.post(
                            "/internal/v1/writing-gradings",
                            gradingId,
                            work.userId(),
                            work.input(),
                            WritingGrade.class,
                            TIMEOUT);
        } catch (AiRefusedException e) {
            gradings.fail(gradingId, e.getMessage());
            return;
        }
        attempts.finishGrading(work.attemptId(), gradingId, answer.model(), answer.result());
    }
}
