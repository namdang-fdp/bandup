package com.bandup.modules.practice.speaking.job;

import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.modules.practice.speaking.entity.HeardTry;
import com.bandup.modules.practice.speaking.service.SpeakingAnswerService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.UUID;

/** Has one try heard. No transaction is open while the AI service works. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingTryJob {
    public static final String KIND = "practice.speaking-try";

    /** The service gives up after 240 seconds and may need more to store its answer. */
    private static final Duration TIMEOUT = Duration.ofSeconds(260);

    SpeakingAnswerService answers;
    AiServiceAdapter ai;

    /** The learner is waiting, so it gives up soon. {@link SpeakingUpkeepJob} ends the try then. */
    @Job(name = "Hear speaking try %0", retries = 3)
    public void run(UUID tryId) {
        var work = answers.prepare(tryId).orElse(null);
        if (work == null) return;
        AiServiceAdapter.Answer<HeardTry> answer;
        try {
            answer =
                    ai.post(
                            "/internal/v1/speaking-tries",
                            tryId,
                            work.userId(),
                            work.input(),
                            HeardTry.class,
                            TIMEOUT);
        } catch (AiRefusedException e) {
            answers.fail(tryId, e.getMessage());
            return;
        }
        answers.succeed(tryId, answer.model(), answer.result());
    }
}
