package com.bandup.modules.practice.mockexam.service;

import com.bandup.modules.practice.attempt.dto.request.SaveAnswersRequest;
import com.bandup.modules.practice.attempt.entity.AttemptSection;
import com.bandup.modules.practice.mockexam.dto.request.FinishSkillRequest;
import com.bandup.modules.practice.mockexam.dto.response.MockExamAudioResponse;
import com.bandup.modules.practice.mockexam.dto.response.MockExamLobbyResponse;
import com.bandup.modules.practice.mockexam.dto.response.MockExamPaperResponse;
import com.bandup.modules.practice.mockexam.dto.response.MockExamResponse;
import com.bandup.modules.practice.mockexam.dto.response.MockExamResultResponse;

import java.util.Collection;
import java.util.Optional;
import java.util.UUID;

/**
 * A whole test under exam conditions. The server alone keeps the time: whoever asks first after the
 * end of a part closes it, a learner or the job. Another learner's exam is NOT_FOUND.
 */
public interface MockExamService {
    MockExamLobbyResponse lobby(UUID actorId, UUID testId);

    MockExamResponse start(UUID actorId, UUID testId);

    /** The exam that is running now. */
    Optional<MockExamResponse> current(UUID actorId);

    MockExamResponse get(UUID actorId, UUID examId);

    MockExamPaperResponse paper(UUID actorId, UUID examId);

    /** Starts a recording, or finds out where it is now. */
    MockExamAudioResponse play(UUID actorId, UUID examId, UUID mediaId);

    MockExamResponse save(UUID actorId, UUID examId, SaveAnswersRequest request);

    /**
     * A part that takes answers right now, for whatever else is saved about it. EXAM_PART_CLOSED
     * for any other part. The exam stays locked until the transaction ends.
     */
    AttemptSection openSection(UUID actorId, UUID examId, UUID sectionId);

    /** Closes a skill for good. Doing it again changes nothing. */
    MockExamResponse finish(UUID actorId, UUID examId, FinishSkillRequest request);

    /** Ends the break early. */
    MockExamResponse goOn(UUID actorId, UUID examId);

    MockExamResponse abandon(UUID actorId, UUID examId);

    /** EXAM_NOT_SUBMITTED until the papers are handed in. */
    MockExamResultResponse result(UUID actorId, UUID examId);

    /** Stops the clocks of exams whose tests no longer exist. */
    void stopOn(Collection<UUID> testIds);

    /** For the job: closes what is over, with what was saved. */
    void closeOverdue(UUID examId);
}
