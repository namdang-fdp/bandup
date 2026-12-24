package com.bandup.modules.practice.scoring.job;

import com.bandup.modules.practice.scoring.enumType.GradingStatus;
import com.bandup.modules.practice.scoring.repository.AiGradingRepository;
import com.bandup.modules.practice.scoring.service.GradingService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/** Ends gradings that never got an answer, so the learner gets the use back and can ask again. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class GradingTimeoutJob {
    /** Longer than every retry of the job and of its event together. */
    private static final Duration MAX_AGE = Duration.ofHours(2);

    AiGradingRepository gradings;
    GradingService service;

    @Recurring(
            id = "practice.end-hanging-gradings",
            interval = "${bandup.grading.timeout-interval:PT5M}")
    @Job(name = "End hanging AI gradings")
    public void end() {
        gradings.findIdsRequestedBefore(GradingStatus.QUEUED, Instant.now().minus(MAX_AGE))
                .forEach(id -> service.fail(id, "TIMEOUT"));
    }
}
