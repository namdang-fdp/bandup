package com.bandup.modules.practice.speaking.job;

import com.bandup.modules.practice.scoring.enumType.GradingStatus;
import com.bandup.modules.practice.speaking.enumType.ExaminerStatus;
import com.bandup.modules.practice.speaking.repository.ExaminerRepository;
import com.bandup.modules.practice.speaking.repository.SpeakingGradingRepository;
import com.bandup.modules.practice.speaking.repository.SpeakingTryRepository;
import com.bandup.modules.practice.speaking.service.ExaminerService;
import com.bandup.modules.practice.speaking.service.SpeakingAnswerService;
import com.bandup.modules.practice.speaking.service.SpeakingGradingService;
import com.bandup.modules.practice.speaking.service.SpeakingRoomService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/** Ends what nobody will end any more, so that no use, room or wait hangs for ever. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingUpkeepJob {
    /** Longer than every retry of the jobs and of their events together. */
    private static final Duration GRADING_AGE = Duration.ofHours(2);

    /** Longer than every retry, and as long as a learner may wait. */
    private static final Duration TRY_AGE = Duration.ofMinutes(20);

    private static final Duration CONVERSION_AGE = Duration.ofHours(1);

    SpeakingRoomService room;
    SpeakingGradingService gradings;
    SpeakingGradingRepository gradingRows;
    SpeakingAnswerService answers;
    SpeakingTryRepository tryRows;
    ExaminerService examiners;
    ExaminerRepository examinerRows;

    /** No retries: the next run does the same. */
    @Recurring(
            id = "practice.keep-up-speaking",
            interval = "${bandup.speaking.upkeep-interval:PT1M}")
    @Job(name = "End hanging speaking sessions, gradings and conversions", retries = 0)
    public void run() {
        room.endForgotten();
        var now = Instant.now();
        gradingRows
                .findIdsRequestedBefore(GradingStatus.QUEUED, now.minus(GRADING_AGE))
                .forEach(id -> gradings.fail(id, "TIMEOUT"));
        gradingRows
                .findByAnswersRequestedAtBefore(now.minus(GRADING_AGE))
                .forEach(row -> gradings.endAnswers(row.getId(), row.getAnswersRequestId(), null));
        tryRows.findIdsCreatedBefore(GradingStatus.QUEUED, now.minus(TRY_AGE))
                .forEach(id -> answers.fail(id, "TIMEOUT"));
        examinerRows
                .findIdsCreatedBefore(ExaminerStatus.CONVERTING, now.minus(CONVERSION_AGE))
                .forEach(id -> examiners.fail(id, "TIMEOUT"));
        examiners.enqueuePortraits();
    }
}
