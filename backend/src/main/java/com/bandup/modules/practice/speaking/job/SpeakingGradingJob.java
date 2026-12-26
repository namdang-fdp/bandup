package com.bandup.modules.practice.speaking.job;

import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.modules.practice.speaking.entity.SpeakingGrade;
import com.bandup.modules.practice.speaking.service.SpeakingGradingService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.UUID;

/** Has one session graded. No transaction is open while the AI service works. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingGradingJob {
    public static final String KIND = "practice.speaking-grading";

    /** The service gives up after 110 seconds and may need more to store its answer. */
    private static final Duration TIMEOUT = Duration.ofSeconds(130);

    SpeakingGradingService gradings;
    AiServiceAdapter ai;

    /**
     * AiUnavailableException leaves this method, so JobRunr tries again, for about 20 minutes.
     * After that {@link SpeakingUpkeepJob} gives up.
     */
    @Job(name = "Grade speaking %0", retries = 6)
    public void run(UUID gradingId) {
        var work = gradings.prepare(gradingId).orElse(null);
        if (work == null) return;
        AiServiceAdapter.Answer<SpeakingGrade> answer;
        try {
            answer =
                    ai.post(
                            "/internal/v1/speaking-gradings",
                            gradingId,
                            work.userId(),
                            work.input(),
                            SpeakingGrade.class,
                            TIMEOUT);
        } catch (AiRefusedException e) {
            gradings.fail(gradingId, e.getMessage());
            return;
        }
        gradings.succeed(gradingId, answer.model(), answer.result());
    }
}
