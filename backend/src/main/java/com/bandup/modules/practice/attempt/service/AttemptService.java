package com.bandup.modules.practice.attempt.service;

import com.bandup.modules.practice.attempt.dto.request.ListAttemptsRequest;
import com.bandup.modules.practice.attempt.dto.request.SaveAnswersRequest;
import com.bandup.modules.practice.attempt.dto.request.StartAttemptRequest;
import com.bandup.modules.practice.attempt.dto.response.AttemptPaperResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptResultResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptSummaryResponse;

import org.springframework.data.domain.Page;

import java.util.UUID;

/** Learners see their own attempts only; any other id is NOT_FOUND. */
public interface AttemptService {
    AttemptResponse start(UUID actorId, StartAttemptRequest request);

    AttemptResponse get(UUID actorId, UUID attemptId);

    AttemptPaperResponse paper(UUID actorId, UUID attemptId);

    AttemptResponse save(UUID actorId, UUID attemptId, SaveAnswersRequest request);

    /** Grades listening and reading. Submitting again returns the first result. */
    AttemptResultResponse submit(UUID actorId, UUID attemptId);

    AttemptResultResponse result(UUID actorId, UUID attemptId);

    /** Newest first. */
    Page<AttemptSummaryResponse> list(UUID actorId, ListAttemptsRequest request);

    void abandon(UUID actorId, UUID attemptId);
}
