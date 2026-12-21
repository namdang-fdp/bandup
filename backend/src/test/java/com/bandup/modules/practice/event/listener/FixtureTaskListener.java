package com.bandup.modules.practice.event.listener;

import com.bandup.infrastructure.job.JobIds;
import com.bandup.modules.practice.event.FixtureTaskRequestedEvent;
import com.bandup.modules.practice.job.FixtureTaskJob;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.scheduling.JobScheduler;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.modulith.events.ApplicationModuleListener;

import java.util.concurrent.atomic.AtomicBoolean;

/** Test fixture: turns the event into a job with a stable ID, the pattern real listeners follow. */
@TestComponent
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class FixtureTaskListener {
    /** Simulates a crash after the job is stored but before the publication completes. */
    public static final AtomicBoolean CRASH_AFTER_ENQUEUE = new AtomicBoolean();

    /** Makes every delivery fail, leaving the publication incomplete. */
    public static final AtomicBoolean ALWAYS_FAIL = new AtomicBoolean();

    JobScheduler jobs;

    @ApplicationModuleListener
    void on(FixtureTaskRequestedEvent event) {
        if (ALWAYS_FAIL.get()) {
            throw new IllegalStateException("listener down");
        }
        jobs.<FixtureTaskJob>enqueue(
                JobIds.stable(FixtureTaskJob.KIND, event.taskId()), job -> job.run(event.taskId()));
        if (CRASH_AFTER_ENQUEUE.get()) {
            throw new IllegalStateException("crashed before the publication completed");
        }
    }
}
