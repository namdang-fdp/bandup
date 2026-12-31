package com.bandup.modules.vocabulary.job;

import com.bandup.modules.vocabulary.repository.SavedWordRepository;
import com.bandup.modules.vocabulary.service.ReadingWordsService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/**
 * Leaves words that never got a meaning to the learner. Only the version before BAND-147 makes
 * words wait, so this can go with the rest of the AI part.
 */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class WordMeaningTimeoutJob {
    /** Longer than its job tried. */
    private static final Duration MAX_AGE = Duration.ofMinutes(6);

    SavedWordRepository words;
    ReadingWordsService service;

    @Recurring(id = "vocabulary.end-hanging-words", interval = "PT1M")
    @Job(name = "End words that wait for a meaning")
    public void end() {
        words.findAttemptsAskedBefore(Instant.now().minus(MAX_AGE)).forEach(service::giveUp);
    }
}
