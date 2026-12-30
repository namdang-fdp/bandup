package com.bandup.modules.vocabulary.event.listener;

import com.bandup.infrastructure.job.JobIds;
import com.bandup.modules.vocabulary.event.DeckPublishedEvent;
import com.bandup.modules.vocabulary.job.DeckLinkJob;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.scheduling.JobScheduler;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Looks for the passage of a deck without waiting for the next day. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeckLinkListener {
    JobScheduler jobs;

    @EventListener(ApplicationReadyEvent.class)
    public void plan() {
        jobs.<DeckLinkJob>enqueue(job -> job.run());
    }

    @ApplicationModuleListener
    void on(DeckPublishedEvent event) {
        jobs.<DeckLinkJob>enqueue(JobIds.stable(DeckLinkJob.KIND, event.id()), job -> job.run());
    }
}
