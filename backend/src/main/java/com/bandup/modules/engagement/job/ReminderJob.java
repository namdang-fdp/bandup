package com.bandup.modules.engagement.job;

import com.bandup.modules.engagement.service.ReminderService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Instant;

/** Reminds learners at the time they chose. The next run is the retry. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ReminderJob {
    ReminderService reminders;

    @Recurring(id = "engagement.remind", interval = "${bandup.reminders.interval}")
    @Job(name = "Send study reminders", retries = 0)
    public void run() {
        reminders.prepare(Instant.now());
        reminders.send(Instant.now());
    }
}
