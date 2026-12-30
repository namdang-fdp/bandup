package com.bandup.modules.practice.speaking.service;

import com.bandup.modules.practice.speaking.dto.response.SpeakingSessionResponse;
import com.bandup.modules.practice.speaking.entity.SpeakingAnswer;
import com.bandup.modules.practice.speaking.entity.SpeakingGrade;
import com.bandup.modules.practice.speaking.entity.SpeakingGrading;
import com.bandup.modules.practice.speaking.entity.SpeakingSession;
import com.bandup.modules.practice.speaking.entity.SpeakingWork;

import java.util.Collection;
import java.util.List;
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

    /**
     * @param given every answer of the session
     */
    SpeakingSessionResponse.Grading toResponse(
            SpeakingSession session, SpeakingGrading grading, List<SpeakingAnswer> given);

    void enqueue(UUID gradingId);

    /** Empty when it is no longer waiting. */
    Optional<SpeakingWork> prepare(UUID gradingId);

    /** Stores the grade, unless it is too late. One that breaks the rubric fails the grading. */
    void succeed(UUID gradingId, String model, SpeakingGrade grade);

    void fail(UUID gradingId, String reason);

    /** Whether some answers of a graded session have no feedback, and nobody asks for it yet. */
    boolean lacksAnswers(SpeakingGrading grading);

    /**
     * Asks for the feedback that is missing. The score stays.
     *
     * @param grading that lacks answers, in a session locked by the caller's transaction
     */
    void requestAnswers(SpeakingGrading grading);

    void enqueueAnswers(UUID gradingId, UUID requestId);

    /** Empty when nobody waits for this request any more. */
    Optional<SpeakingWork> prepareAnswers(UUID gradingId, UUID requestId);

    /**
     * Adds what came, unless it is too late.
     *
     * @param grade null when nothing came
     */
    void endAnswers(UUID gradingId, UUID requestId, SpeakingGrade grade);
}
