package com.bandup.modules.community.job;

import com.bandup.modules.community.service.BlogReportService;
import com.bandup.modules.community.service.PostViewService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Instant;

/** Forgets who read what yesterday, and who sent reports that were closed long ago. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class BlogClearJob {
    PostViewService views;
    BlogReportService reports;

    @Recurring(id = "community.clear", interval = "PT1H")
    @Job(name = "Forget readers and reporters")
    public void clear() {
        views.forget(Instant.now());
        reports.forgetReporters(Instant.now());
    }
}
