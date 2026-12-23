package com.bandup.modules.practice.attempt.service;

import com.bandup.modules.practice.attempt.dto.request.SaveAnswersRequest;
import com.bandup.modules.practice.attempt.dto.request.StartAttemptRequest;
import com.bandup.modules.practice.attempt.dto.response.AttemptPaperResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;

import java.util.UUID;

/** Learners see their own attempts only; any other id is NOT_FOUND. */
public interface AttemptService {
    AttemptResponse start(UUID actorId, StartAttemptRequest request);

    AttemptResponse get(UUID actorId, UUID attemptId);

    AttemptPaperResponse paper(UUID actorId, UUID attemptId);

    AttemptResponse save(UUID actorId, UUID attemptId, SaveAnswersRequest request);

    void abandon(UUID actorId, UUID attemptId);
}
