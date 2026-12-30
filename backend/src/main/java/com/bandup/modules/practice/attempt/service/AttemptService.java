package com.bandup.modules.practice.attempt.service;

import com.bandup.modules.practice.api.dto.LatestPart;
import com.bandup.modules.practice.attempt.dto.request.FlagTestRequest;
import com.bandup.modules.practice.attempt.dto.request.ListAttemptsRequest;
import com.bandup.modules.practice.attempt.dto.request.SaveAnswersRequest;
import com.bandup.modules.practice.attempt.dto.request.StartAttemptRequest;
import com.bandup.modules.practice.attempt.dto.response.AttemptFlagResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptPaperResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptPartResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptResultResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptSummaryResponse;
import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.attempt.enumType.AttemptMode;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.scoring.dto.response.GradingResponse;
import com.bandup.modules.practice.scoring.entity.WritingGrade;

import org.springframework.data.domain.Page;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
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

    /**
     * The last submission of each part of each open test, work on older versions included. A test
     * the learner is taking as a mock exam is left out.
     */
    List<AttemptPartResponse> takenParts(UUID actorId);

    /** The same with tests that are closed now, whose parts have no {@code openTestId}. */
    List<LatestPart> latestParts(UUID actorId);

    /** NOT_FOUND, ATTEMPT_NOT_SUBMITTED or TEST_UNDER_EXAM unless the learner may see answers. */
    Attempt submitted(UUID actorId, UUID attemptId);

    void abandon(UUID actorId, UUID attemptId);

    /** Ends what is still open on tests that no longer exist. Nobody could read the paper. */
    void abandonOn(Collection<UUID> testIds);

    /** The learner's own attempt, unless what they did before must not help them now. */
    Attempt readable(UUID actorId, UUID attemptId);

    /**
     * The learner's own practice, while it still takes answers. Its row stays locked until the
     * transaction ends.
     */
    Attempt lockOpen(UUID actorId, UUID attemptId);

    /** Whether the learner handed in any part of one of these tests by then. */
    boolean took(UUID actorId, Collection<UUID> testIds, Instant then);

    // Mock exams. Their slice keeps the time, so the methods above refuse one that is running.

    /** Takes every part of the test. No part is open yet. Nobody can have two running exams. */
    Attempt startExam(UUID actorId, UUID testId);

    /** The learner's own mock exam. Its row stays locked until the transaction ends. */
    Attempt lockExam(UUID actorId, UUID attemptId);

    /** For jobs, which act for nobody. */
    Attempt lockExam(UUID attemptId);

    /** The parts of one skill with what was saved. None without a skill. */
    List<AttemptResponse.Section> saved(Attempt attempt, Skill skill);

    /** Saves answers to one skill only. A question of another one is INVALID_REQUEST. */
    void write(Attempt attempt, Skill skill, List<SaveAnswersRequest.AnswerItem> answers);

    /**
     * Hands in listening, reading and writing: grades them and tells other modules. Does nothing
     * when that happened before.
     */
    void finish(Attempt attempt, Instant submittedAt);
}
