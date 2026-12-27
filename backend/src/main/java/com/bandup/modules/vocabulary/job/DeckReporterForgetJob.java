package com.bandup.modules.vocabulary.job;

import com.bandup.modules.vocabulary.service.DeckFlagService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Instant;

/** Forgets who sent reports that were closed long ago. The next run is the retry. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeckReporterForgetJob {
    DeckFlagService flags;

    @Recurring(id = "vocabulary.forget-reporters", interval = "PT1H")
    @Job(name = "Forget who sent old closed reports about decks", retries = 0)
    public void run() {
        flags.forgetReporters(Instant.now());
    }
}
