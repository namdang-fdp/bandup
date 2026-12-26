package com.bandup.modules.practice.attempt.service;

import com.bandup.modules.practice.attempt.dto.request.FlagTestRequest;
import com.bandup.modules.practice.attempt.dto.request.ListAttemptsRequest;
import com.bandup.modules.practice.attempt.dto.request.SaveAnswersRequest;
import com.bandup.modules.practice.attempt.dto.request.StartAttemptRequest;
import com.bandup.modules.practice.attempt.dto.response.AttemptFlagResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptPaperResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptResultResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptSummaryResponse;
import com.bandup.modules.practice.attempt.enumType.AttemptMode;
import com.bandup.modules.practice.scoring.dto.response.GradingResponse;
import com.bandup.modules.practice.scoring.entity.WritingGrade;

import org.springframework.data.domain.Page;

import java.util.UUID;

/** Learners see their own attempts only; any other id is NOT_FOUND. */
public interface AttemptService {
    AttemptResponse start(UUID actorId, StartAttemptRequest request);

    AttemptResponse start(UUID actorId, StartAttemptRequest request, AttemptMode mode);

    AttemptResponse get(UUID actorId, UUID attemptId);

    AttemptPaperResponse paper(UUID actorId, UUID attemptId);

    AttemptResponse save(UUID actorId, UUID attemptId, SaveAnswersRequest request);

    /** Grades listening and reading. Submitting again returns the first result. */
    AttemptResultResponse submit(UUID actorId, UUID attemptId);

    AttemptResultResponse result(UUID actorId, UUID attemptId);

    /** Asks AI to grade one essay of a submitted attempt. {@link #result} shows the outcome. */
    GradingResponse requestGrading(UUID actorId, UUID attemptId, UUID questionId);

    /**
     * Reports something wrong with the test: a question of this attempt, or all of it. A wrong
     * answer can only be reported once the attempt is submitted.
     */
    AttemptFlagResponse flag(UUID actorId, UUID attemptId, FlagTestRequest request);

    /** For the grading job. Does nothing when the grading already ended. */
    void finishGrading(UUID attemptId, UUID gradingId, String model, WritingGrade grade);

    /** Newest first. */
    Page<AttemptSummaryResponse> list(UUID actorId, ListAttemptsRequest request);

    void abandon(UUID actorId, UUID attemptId);
}
