package com.bandup.modules.vocabulary.job;

import com.bandup.modules.vocabulary.enumType.IdeaStatus;
import com.bandup.modules.vocabulary.repository.IdeaExerciseRepository;
import com.bandup.modules.vocabulary.service.IdeaService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/** Ends answers that never got feedback, so the learner can send again. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class IdeaTimeoutJob {
    /** Longer than the three tries of the job and the waits between them. */
    private static final Duration MAX_AGE = Duration.ofMinutes(6);

    IdeaExerciseRepository exercises;
    IdeaService service;

    @Recurring(id = "vocabulary.end-hanging-ideas", interval = "PT1M")
    @Job(name = "End hanging ideas")
    public void end() {
        exercises
                .findIdsCreatedBefore(IdeaStatus.SUBMITTED, Instant.now().minus(MAX_AGE))
                .forEach(id -> service.fail(id, "TIMEOUT"));
    }
}
