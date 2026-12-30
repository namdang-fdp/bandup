package com.bandup.modules.vocabulary.job;

import com.bandup.modules.vocabulary.service.DeckReadingService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

/** Finds the passage of decks that name one in their source. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeckLinkJob {
    public static final String KIND = "vocabulary.link-decks";

    DeckReadingService readings;

    /** Once a day, because a test may be published after its deck. */
    @Recurring(id = KIND, interval = "P1D")
    @Job(name = "Link decks to their passages", retries = 2)
    public void run() {
        readings.linkAll();
    }
}
