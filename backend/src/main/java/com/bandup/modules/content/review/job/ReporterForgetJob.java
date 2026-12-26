package com.bandup.modules.content.review.job;

import com.bandup.modules.content.review.service.QuestionFlagService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Instant;

/** Forgets who sent reports that were closed long ago. The next run is the retry. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ReporterForgetJob {
    QuestionFlagService flags;

    @Recurring(id = "content.forget-reporters", interval = "PT1H")
    @Job(name = "Forget who sent old closed reports", retries = 0)
    public void run() {
        flags.forgetReporters(Instant.now());
    }
}
