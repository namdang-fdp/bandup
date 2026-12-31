package com.bandup.modules.vocabulary.job;

import com.bandup.modules.vocabulary.service.ReadingWordsService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Makes cards of the words of one submitted attempt. It asks no AI any more; the name and the
 * method stay, because JobRunr finds waiting jobs by them.
 */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class WordMeaningJob {
    public static final String KIND = "vocabulary.word-meanings";

    ReadingWordsService words;

    @Job(name = "Make cards of the words of attempt %0", retries = 2)
    public void run(UUID attemptId) {
        words.collect(attemptId);
    }
}
