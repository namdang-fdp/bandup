package com.bandup.modules.practice.mockexam.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.ai.AiGate;
import com.bandup.infrastructure.ai.SpeechGate;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.attempt.entity.AttemptSection;
import com.bandup.modules.practice.attempt.enumType.AttemptStatus;
import com.bandup.modules.practice.attempt.enumType.SectionStatus;
import com.bandup.modules.practice.attempt.service.AttemptService;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.mockexam.dto.request.OpenSpeakingRequest;
import com.bandup.modules.practice.mockexam.dto.response.MockExamSpeakingResponse;
import com.bandup.modules.practice.mockexam.entity.MockExamRun;
import com.bandup.modules.practice.mockexam.enumType.ExamSpeakingAccess;
import com.bandup.modules.practice.mockexam.enumType.ExamSpeakingState;
import com.bandup.modules.practice.mockexam.exception.MockExamError;
import com.bandup.modules.practice.mockexam.repository.MockExamRunRepository;
import com.bandup.modules.practice.mockexam.service.ExamSpeakingService;
import com.bandup.modules.practice.scoring.enumType.GradingStatus;
import com.bandup.modules.practice.scoring.service.ScoringService;
import com.bandup.modules.practice.speaking.dto.response.SpeakingSessionResponse;
import com.bandup.modules.practice.speaking.entity.SpeakingOrder;
import com.bandup.modules.practice.speaking.enumType.SpeakingMode;
import com.bandup.modules.practice.speaking.service.SpeakingService;
import com.bandup.modules.practice.speaking.service.VoiceService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ExamSpeakingServiceImpl implements ExamSpeakingService {
    private static final RateLimit OPEN_LIMIT = new RateLimit("mock-exam-speaking", 6, 40);

    MockExamRunRepository runs;
    AttemptService attempts;
    ScoringService scoring;
    SpeakingService speaking;
    VoiceService voices;
    BillingApi billing;
    ControlApi control;
    AiGate gate;
    SpeechGate speech;
    RateLimiter limiter;
    TransactionTemplate transaction;

    @Override
    @Transactional(readOnly = true)
    public MockExamSpeakingResponse describe(Attempt attempt, MockExamRun run) {
        if (attempt.getSubmittedAt() == null) return null;
        var session = session(attempt, run);
        return new MockExamSpeakingResponse(
                state(run, session),
                access(attempt.getUserId()),
                run.getSpeakingDeadlineAt(),
                run.getSpeakingSessionId(),
                session == null ? null : session.endReason());
    }

    private SpeakingSessionResponse session(Attempt attempt, MockExamRun run) {
        return run.getSpeakingSessionId() == null
                ? null
                : speaking.get(attempt.getUserId(), run.getSpeakingSessionId());
    }

    /** Always from the session itself, because the event about its end may still be on its way. */
    private static ExamSpeakingState state(MockExamRun run, SpeakingSessionResponse session) {
        if (session != null && session.status().open()) return ExamSpeakingState.OPEN;
        if (counts(session))
            return switch (session.grading().status()) {
                case SUCCEEDED -> ExamSpeakingState.GRADED;
                case FAILED -> ExamSpeakingState.GRADING_FAILED;
                default -> ExamSpeakingState.GRADING;
            };
        if (run.getSpeakingSkippedAt() != null) return ExamSpeakingState.SKIPPED;
        return Instant.now().isBefore(run.getSpeakingDeadlineAt())
                ? ExamSpeakingState.READY
                : ExamSpeakingState.EXPIRED;
    }

    /** Only a session in which the learner said something is ever graded. */
    private static boolean counts(SpeakingSessionResponse session) {
        return session != null && session.grading() != null;
    }

    @Override
    public ExamSpeakingAccess access(UUID userId) {
        return gate.accepting()
                        && control.open(ControlApi.SPEAKING_ROOM, userId)
                        && !speech.rooms().isEmpty()
                ? ExamSpeakingAccess.valueOf(
                        billing.access(userId, BillingApi.SPEAKING_LIVE).status())
                : ExamSpeakingAccess.OFF;
    }

    @Override
    public MockExamSpeakingResponse open(UUID actorId, UUID examId, OpenSpeakingRequest request) {
        limiter.check(OPEN_LIMIT, actorId);
        // Before the transaction: the list may have to come from ai-service.
        if (request.voice() != null) voices.require(request.voice());
        transaction.executeWithoutResult(status -> save(actorId, examId, request));
        return transaction.execute(status -> read(actorId, examId));
    }

    private void save(UUID actorId, UUID examId, OpenSpeakingRequest request) {
        var attempt = attempts.lockExam(actorId, examId);
        var run = runs.findByAttemptId(examId).orElseThrow();
        requireSpeakable(attempt, run);
        var before = run.getSpeakingSessionId();
        var session =
                speaking.open(
                        new SpeakingOrder(
                                actorId,
                                attempt.getTestId(),
                                null,
                                SpeakingMode.EXAM,
                                request.examinerId(),
                                request.voice(),
                                request.room(),
                                parts(attempt).getFirst().getId()));
        run.setSpeakingSessionId(session.id());
        // Written first: the bulk updates of billing may clear what is not flushed.
        runs.saveAndFlush(run);
        // The event about the last try may be late, and its use may be the only one there is.
        if (before != null) billing.release(before);
        billing.hold(session.id(), actorId, BillingApi.SPEAKING_LIVE);
    }

    private void requireSpeakable(Attempt attempt, MockExamRun run) {
        requireSubmitted(attempt);
        switch (state(run, session(attempt, run))) {
            // A room that somebody is in refuses by itself, with the id to go back to.
            case READY, OPEN -> {}
            default -> throw new ApiException(MockExamError.EXAM_PART_CLOSED, null);
        }
    }

    private static void requireSubmitted(Attempt attempt) {
        if (attempt.getStatus() == AttemptStatus.ABANDONED)
            throw new ApiException(MockExamError.EXAM_CLOSED, null);
        if (attempt.getSubmittedAt() == null)
            throw new ApiException(MockExamError.EXAM_NOT_SUBMITTED, null);
    }

    private static List<AttemptSection> parts(Attempt attempt) {
        return attempt.getSections().stream()
                .filter(section -> section.getSkill() == Skill.SPEAKING)
                .toList();
    }

    private MockExamSpeakingResponse read(UUID actorId, UUID examId) {
        return describe(
                attempts.lockExam(actorId, examId), runs.findByAttemptId(examId).orElseThrow());
    }

    @Override
    public MockExamSpeakingResponse skip(UUID actorId, UUID examId) {
        transaction.executeWithoutResult(status -> leaveOut(actorId, examId));
        return transaction.execute(status -> read(actorId, examId));
    }

    private void leaveOut(UUID actorId, UUID examId) {
        var attempt = attempts.lockExam(actorId, examId);
        requireSubmitted(attempt);
        var run = runs.findByAttemptId(examId).orElseThrow();
        switch (state(run, session(attempt, run))) {
            case SKIPPED -> {
                return;
            }
            case OPEN -> speaking.cancel(actorId, run.getSpeakingSessionId());
            case READY -> {}
            default -> throw new ApiException(MockExamError.EXAM_PART_CLOSED, null);
        }
        // Still open: the learner is in the room, and that session may count.
        if (state(run, session(attempt, run)) == ExamSpeakingState.OPEN)
            throw new ApiException(MockExamError.EXAM_PART_CLOSED, null);
        run.setSpeakingSkippedAt(now());
        runs.saveAndFlush(run);
    }

    @Override
    @Transactional
    public void settle(UUID userId, UUID attemptSectionId, UUID sessionId) {
        var examId = runs.findExamOf(attemptSectionId).orElse(null);
        if (examId == null) return;
        var attempt = attempts.lockExam(examId);
        var run = runs.findByAttemptId(examId).orElseThrow();
        var session = speaking.get(userId, sessionId);
        if (session.status().open()) return;
        if (!counts(session)) {
            billing.release(sessionId);
            return;
        }
        if (run.getSpokenAt() == null) {
            run.setSpokenAt(session.endedAt());
            for (var part : parts(attempt)) {
                part.setStatus(SectionStatus.SUBMITTED);
                part.setSubmittedAt(session.endedAt());
            }
            runs.saveAndFlush(run);
        }
        if (session.grading().status() == GradingStatus.SUCCEEDED)
            scoring.gradeSpeaking(attempt, session.grading().score());
        // Last, because it may clear what is not flushed.
        billing.commit(sessionId);
    }

    /** As precise as Postgres stores it, so a reply equals what is read back later. */
    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MICROS);
    }
}
