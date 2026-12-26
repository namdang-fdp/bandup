package com.bandup.modules.practice.speaking.service;

import com.bandup.modules.practice.speaking.dto.response.SpeakingSessionResponse;
import com.bandup.modules.practice.speaking.entity.SpeakingGrade;
import com.bandup.modules.practice.speaking.entity.SpeakingGrading;
import com.bandup.modules.practice.speaking.entity.SpeakingSession;
import com.bandup.modules.practice.speaking.entity.SpeakingWork;

import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

public interface SpeakingGradingService {
    /**
     * Queues a grading, unless one is waiting or done.
     *
     * @param session over, with something said, and locked by the caller's transaction
     */
    void request(SpeakingSession session);

    /** The newest try of each session. Sessions without one are absent. */
    Map<UUID, SpeakingGrading> latest(Collection<UUID> sessionIds);

    SpeakingSessionResponse.Grading toResponse(SpeakingSession session, SpeakingGrading grading);

    void enqueue(UUID gradingId);

    /** Empty when it is no longer waiting. */
    Optional<SpeakingWork> prepare(UUID gradingId);

    /** Stores the grade, unless it is too late. One that breaks the rubric fails the grading. */
    void succeed(UUID gradingId, String model, SpeakingGrade grade);

    void fail(UUID gradingId, String reason);
}
