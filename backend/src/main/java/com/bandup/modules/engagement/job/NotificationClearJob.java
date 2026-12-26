package com.bandup.modules.engagement.job;

import com.bandup.modules.engagement.service.NotificationService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Instant;

/** Deletes old notifications. The next run is the retry. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class NotificationClearJob {
    NotificationService notifications;

    @Recurring(id = "engagement.clear-notifications", interval = "PT1H")
    @Job(name = "Delete old notifications", retries = 0)
    public void run() {
        notifications.clear(Instant.now());
    }
}
