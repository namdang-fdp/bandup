package com.bandup.modules.identity.event.listener;

import com.bandup.infrastructure.job.JobIds;
import com.bandup.modules.billing.event.PlanEndingEvent;
import com.bandup.modules.identity.job.PlanMailJob;
import com.bandup.modules.identity.service.PlanMailService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.scheduling.JobScheduler;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** May run twice for one event. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PlanEndingListener {
    PlanMailService mails;
    JobScheduler jobs;

    @ApplicationModuleListener
    void on(PlanEndingEvent event) {
        var id = event.noticeId();
        mails.record(id, event.userId(), event.planName(), event.endsAt(), event.lastDay());
        jobs.<PlanMailJob>enqueue(JobIds.stable(PlanMailJob.KIND, id), job -> job.run(id));
    }
}
