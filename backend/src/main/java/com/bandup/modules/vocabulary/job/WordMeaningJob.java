package com.bandup.modules.vocabulary.job;

import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.modules.vocabulary.entity.WordMeanings;
import com.bandup.modules.vocabulary.service.ReadingWordsService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.UUID;

/**
 * Makes cards of the words of one submitted attempt. Asks AI at most once about all of them, and no
 * transaction is open while it works.
 */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class WordMeaningJob {
    public static final String KIND = "vocabulary.word-meanings";

    /** The service gives up after 70 seconds and may need more to store its answer. */
    private static final Duration TIMEOUT = Duration.ofSeconds(85);

    ReadingWordsService words;
    AiServiceAdapter ai;

    /**
     * AiUnavailableException leaves this method, so JobRunr tries again soon. After that {@link
     * WordMeaningTimeoutJob} leaves the words to the learner.
     */
    @Job(name = "Make cards of the words of attempt %0", retries = 2)
    public void run(UUID attemptId) {
        words.collect(attemptId);
        var work = words.waiting(attemptId).orElse(null);
        if (work == null) return;
        WordMeanings answer;
        try {
            answer =
                    ai.post(
                                    "/internal/v1/word-meanings",
                                    attemptId,
                                    work.userId(),
                                    work.input(),
                                    WordMeanings.class,
                                    TIMEOUT)
                            .result();
        } catch (AiRefusedException e) {
            words.giveUp(attemptId);
            return;
        }
        if (answer.fits(work.wordIds().size())) words.settle(attemptId, work, answer);
        else words.giveUp(attemptId);
    }
}
