package com.bandup.modules.vocabulary.job;

import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.modules.vocabulary.entity.IdeaResult;
import com.bandup.modules.vocabulary.service.IdeaService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.UUID;

/** Gets the feedback on one answer. No transaction is open while the AI service works. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class IdeaFeedbackJob {
    public static final String KIND = "vocabulary.idea-feedback";

    /** The service gives up after 70 seconds and may need more to store its answer. */
    private static final Duration TIMEOUT = Duration.ofSeconds(85);

    IdeaService ideas;
    AiServiceAdapter ai;

    /**
     * AiUnavailableException leaves this method, so JobRunr tries again soon: the learner is
     * waiting. After that {@link IdeaTimeoutJob} gives up.
     */
    @Job(name = "Give feedback on idea %0", retries = 2)
    public void run(UUID exerciseId) {
        var work = ideas.prepare(exerciseId).orElse(null);
        if (work == null) return;
        AiServiceAdapter.Answer<IdeaResult> answer;
        try {
            answer =
                    ai.post(
                            "/internal/v1/idea-feedback",
                            exerciseId,
                            work.userId(),
                            work.input(),
                            IdeaResult.class,
                            TIMEOUT);
        } catch (AiRefusedException e) {
            ideas.fail(exerciseId, e.getMessage());
            return;
        }
        ideas.succeed(exerciseId, answer.model(), answer.result());
    }
}
