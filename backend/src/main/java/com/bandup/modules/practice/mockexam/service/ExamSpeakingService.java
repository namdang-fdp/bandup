package com.bandup.modules.practice.mockexam.service;

import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.mockexam.dto.request.OpenSpeakingRequest;
import com.bandup.modules.practice.mockexam.dto.response.MockExamSpeakingResponse;
import com.bandup.modules.practice.mockexam.entity.MockExamRun;
import com.bandup.modules.practice.mockexam.enumType.ExamSpeakingAccess;

import java.util.UUID;

/**
 * The speaking part of a mock exam. It is spoken once, after the papers and within a day. A room
 * that was busy or broke down counts as nothing: the learner tries again and keeps the use.
 */
public interface ExamSpeakingService {
    /** Whether this learner could open the room now. */
    ExamSpeakingAccess access(UUID userId);

    /** Null before the papers are handed in. */
    MockExamSpeakingResponse describe(Attempt attempt, MockExamRun run);

    /** Opens the room and holds one use. A room that was opened but never entered makes way. */
    MockExamSpeakingResponse open(UUID actorId, UUID examId, OpenSpeakingRequest request);

    /** Leaves the part out for good. */
    MockExamSpeakingResponse skip(UUID actorId, UUID examId);

    /** A session of this part is over or was graded. May come twice, and after a newer one. */
    void settle(UUID userId, UUID attemptSectionId, UUID sessionId);
}
