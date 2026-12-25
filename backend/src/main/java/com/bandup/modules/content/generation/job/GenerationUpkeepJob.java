package com.bandup.modules.content.generation.job;

import com.bandup.modules.content.generation.repository.GenerationTryRepository;
import com.bandup.modules.content.generation.repository.TestGenerationRepository;
import com.bandup.modules.content.generation.service.TestGenerationService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/** Ends generations whose job is lost, and forgets what nobody needs any more. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class GenerationUpkeepJob {
    /** A failed generation only waits to be tried again. */
    private static final Duration FAILED_AGE = Duration.ofDays(7);

    /** Only the tries of today are counted. */
    private static final Duration TRY_AGE = Duration.ofDays(2);

    TestGenerationService service;
    TestGenerationRepository generations;
    GenerationTryRepository tries;

    @Recurring(
            id = "content.keep-up-generations",
            interval = "${bandup.content.import-interval:PT5M}")
    @Job(name = "End hanging generations and clean up")
    public void run() {
        service.failHanging();
        var now = Instant.now();
        generations.forgetMarksOfPublishedTests();
        generations.deleteUseless(now.minus(FAILED_AGE));
        tries.deleteBefore(now.minus(TRY_AGE));
    }
}
