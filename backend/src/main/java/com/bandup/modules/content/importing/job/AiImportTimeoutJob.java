package com.bandup.modules.content.importing.job;

import com.bandup.modules.content.importing.service.AiImportService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

/** Ends imports whose job is lost, so their use of the plan comes back. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AiImportTimeoutJob {
    AiImportService service;

    @Recurring(
            id = "content.end-hanging-ai-imports",
            interval = "${bandup.content.import-interval:PT5M}")
    @Job(name = "End hanging imports by AI")
    public void end() {
        service.failHanging();
    }
}
