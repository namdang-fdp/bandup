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

import java.util.UUID;

/** Asks for the feedback that is missing in a graded session. The score stays as it is. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingAnswersJob {
    public static final String KIND = "practice.speaking-answers";

    SpeakingGradingService gradings;
    AiServiceAdapter ai;

    @Job(name = "Explain speaking answers %0", retries = 6)
    public void run(UUID gradingId, UUID requestId) {
        var work = gradings.prepareAnswers(gradingId, requestId).orElse(null);
        if (work == null) return;
        AiServiceAdapter.Answer<SpeakingGrade> answer;
        try {
            answer =
                    ai.post(
                            "/internal/v1/speaking-gradings",
                            requestId,
                            work.userId(),
                            work.input(),
                            SpeakingGrade.class,
                            SpeakingGradingJob.TIMEOUT);
        } catch (AiRefusedException e) {
            gradings.endAnswers(gradingId, requestId, null);
            return;
        }
        gradings.endAnswers(gradingId, requestId, answer.result());
    }
}
