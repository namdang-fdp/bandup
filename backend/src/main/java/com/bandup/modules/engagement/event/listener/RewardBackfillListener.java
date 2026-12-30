package com.bandup.modules.engagement.event.listener;

import com.bandup.modules.engagement.job.RewardBackfillJob;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.scheduling.JobScheduler;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Plans the job for earlier learners. JobRunr ignores an id that it knows already. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RewardBackfillListener {
    private static final UUID ID = UUID.fromString("5b0f4d0e-6c1c-4a57-9d1b-2f6f0a1e1229");

    JobScheduler jobs;

    @EventListener(ApplicationReadyEvent.class)
    public void plan() {
        jobs.<RewardBackfillJob>enqueue(ID, job -> job.run());
    }
}
