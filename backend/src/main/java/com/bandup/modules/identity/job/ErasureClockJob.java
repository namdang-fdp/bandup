package com.bandup.modules.identity.job;

import com.bandup.modules.identity.service.AccountErasureService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.jobrunr.scheduling.JobScheduler;
import org.springframework.stereotype.Component;

import java.time.Instant;

/** Starts the deletions whose day of waiting is over, and forgets old orders. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ErasureClockJob {
    AccountErasureService erasures;
    JobScheduler jobs;

    /** No retries: the next run does the same. */
    @Recurring(id = "identity.erase-accounts", interval = "${bandup.erasure.interval:PT1M}")
    @Job(name = "Start due account deletions", retries = 0)
    public void run() {
        var now = Instant.now();
        // The same id for the same run of an order, so this never queues it twice.
        for (var due : erasures.due(now))
            jobs.<ErasureJob>enqueue(due.jobId(), job -> job.run(due.id()));
        erasures.clear(now);
    }
}
