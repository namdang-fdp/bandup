package com.bandup.modules.analytics.service;

import com.bandup.modules.analytics.dto.request.ConfirmConfidenceRequest;
import com.bandup.modules.analytics.dto.request.RecordEventsRequest;
import com.bandup.modules.analytics.dto.response.AttemptAnalysisResponse;

import java.util.UUID;

public interface AnalysisService {
    /** Keeps what is new. For a submitted attempt the guesses are made again. */
    void record(UUID actorId, RecordEventsRequest request);

    /**
     * Computes a submitted attempt from what is stored now, so calling it again, late or in any
     * order ends the same. Does nothing for one that is still open.
     */
    void refresh(UUID attemptId);

    AttemptAnalysisResponse get(UUID actorId, UUID attemptId);

    AttemptAnalysisResponse confirm(UUID actorId, UUID attemptId, ConfirmConfidenceRequest request);
}
