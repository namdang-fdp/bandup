package com.bandup.modules.practice.speaking.job;

import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.practice.speaking.entity.SpeakingAnswer;
import com.bandup.modules.practice.speaking.entity.SpeakingTry;
import com.bandup.modules.practice.speaking.repository.SpeakingAnswerRepository;
import com.bandup.modules.practice.speaking.repository.SpeakingTryRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Component;

import java.time.Instant;

/** Deletes recordings after 30 days, as the privacy page promises. Words and scores stay. */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RecordingRetentionJob {
    /** What is left over comes with the next run. */
    private static final int BATCH = 500;

    SpeakingAnswerRepository answers;
    SpeakingTryRepository tries;
    ObjectStorage storage;

    @Recurring(
            id = "practice.delete-old-recordings",
            interval = "${bandup.speaking.retention-interval:PT1H}")
    @Job(name = "Delete old speaking recordings", retries = 0)
    public void run() {
        for (var answer : answers.findByRecordingExpiresAtBefore(Instant.now(), Limit.of(BATCH)))
            delete(answer);
        for (var item : tries.findByRecordingExpiresAtBefore(Instant.now(), Limit.of(BATCH)))
            delete(item);
    }

    private void delete(SpeakingTry item) {
        try {
            storage.delete(item.getRecordingKey());
            tries.forgetRecording(item.getId());
        } catch (RuntimeException e) {
            log.warn(
                    "Could not delete the recording of try {}: {}",
                    item.getId(),
                    e.getClass().getSimpleName());
        }
    }

    /** The object first: a row without an object is found again, an object without a row is not. */
    private void delete(SpeakingAnswer answer) {
        try {
            storage.delete(answer.getRecordingKey());
            answer.forgetRecording();
            answers.save(answer);
        } catch (RuntimeException e) {
            log.warn(
                    "Could not delete the recording of {}: {}",
                    answer.getId(),
                    e.getClass().getSimpleName());
        }
    }
}
