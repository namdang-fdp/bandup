package com.bandup.modules.content.catalog.job;

import com.bandup.modules.content.catalog.service.DuplicateService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

/**
 * Prints tests that were published before there were prints, or under older rules. The next run is
 * the retry.
 */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class QuestionPrintJob {
    DuplicateService duplicates;

    @Recurring(id = "content.print-questions", interval = "PT1H")
    @Job(name = "Print the questions of published tests", retries = 0)
    public void run() {
        while (duplicates.printPublished()) {}
    }
}
