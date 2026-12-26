package com.bandup.modules.content.generation.job;

import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.generation.entity.GenerationAudio;
import com.bandup.modules.content.generation.repository.GenerationAudioRepository;
import com.bandup.modules.content.generation.repository.GenerationTryRepository;
import com.bandup.modules.content.generation.repository.TestGenerationRepository;
import com.bandup.modules.content.generation.service.TestGenerationService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/** Ends generations whose job is lost, and forgets what nobody needs any more. */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class GenerationUpkeepJob {
    /** A failed generation only waits to be tried again. */
    private static final Duration FAILED_AGE = Duration.ofDays(7);

    /** Only the tries of today are counted. */
    private static final Duration TRY_AGE = Duration.ofDays(2);

    /** Longer than any link to write lives, and any call that has one. */
    private static final Duration AUDIO_AGE = Duration.ofMinutes(15);

    TestGenerationService service;
    TestGenerationRepository generations;
    GenerationTryRepository tries;
    GenerationAudioRepository audio;
    TestDraftService drafts;
    ObjectStorage storage;

    @Recurring(
            id = "content.keep-up-generations",
            interval = "${bandup.content.import-interval:PT5M}")
    @Job(name = "End hanging generations and clean up")
    public void run() {
        service.failHanging();
        var now = Instant.now();
        generations.forgetMarksOfPublishedTests();
        generations.deleteUseless(now.minus(FAILED_AGE));
        tries.deleteBefore(now.minus(TRY_AGE));
        for (var sound : audio.findUseless(now.minus(AUDIO_AGE))) delete(sound);
    }

    /** The object first: a row without an object is found again, an object without a row is not. */
    private void delete(GenerationAudio sound) {
        try {
            // The recording belongs to the draft now, if there is one.
            if (!drafts.isUsed(sound.getObjectKey())) storage.delete(sound.getObjectKey());
            audio.delete(sound);
        } catch (RuntimeException e) {
            log.warn("Could not delete sound {}: {}", sound.getId(), e.getClass().getName());
        }
    }
}
