package com.bandup.modules.practice.speaking.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ai.AiGate;
import com.bandup.infrastructure.ai.SpeechGate;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.side.Side;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.billing.api.dto.FeatureAccess;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.exception.PracticeError;
import com.bandup.modules.practice.scoring.enumType.GradingStatus;
import com.bandup.modules.practice.speaking.dto.request.ListSpeakingRequest;
import com.bandup.modules.practice.speaking.dto.request.StartSpeakingRequest;
import com.bandup.modules.practice.speaking.dto.response.ExaminerResponse;
import com.bandup.modules.practice.speaking.dto.response.RoomTicketResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingQueueResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingSessionResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingSummaryResponse;
import com.bandup.modules.practice.speaking.entity.AnswerFeedback;
import com.bandup.modules.practice.speaking.entity.Examiner;
import com.bandup.modules.practice.speaking.entity.SpeakingAnswer;
import com.bandup.modules.practice.speaking.entity.SpeakingOrder;
import com.bandup.modules.practice.speaking.entity.SpeakingSession;
import com.bandup.modules.practice.speaking.enumType.EndReason;
import com.bandup.modules.practice.speaking.enumType.SpeakingStatus;
import com.bandup.modules.practice.speaking.exception.SpeakingError;
import com.bandup.modules.practice.speaking.mapper.SpeakingMapper;
import com.bandup.modules.practice.speaking.policy.RoomScriptPolicy;
import com.bandup.modules.practice.speaking.policy.RoomTicketPolicy;
import com.bandup.modules.practice.speaking.policy.SpeakingRubricPolicy;
import com.bandup.modules.practice.speaking.policy.SpeechMeasurePolicy;
import com.bandup.modules.practice.speaking.policy.VoicePolicy;
import com.bandup.modules.practice.speaking.repository.SpeakingAnswerRepository;
import com.bandup.modules.practice.speaking.repository.SpeakingSessionRepository;
import com.bandup.modules.practice.speaking.service.ExaminerService;
import com.bandup.modules.practice.speaking.service.SpeakingAnswerService;
import com.bandup.modules.practice.speaking.service.SpeakingGradingService;
import com.bandup.modules.practice.speaking.service.SpeakingQueueService;
import com.bandup.modules.practice.speaking.service.SpeakingRoomService;
import com.bandup.modules.practice.speaking.service.SpeakingService;
import com.bandup.modules.practice.speaking.service.VoiceService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingServiceImpl implements SpeakingService {
    private static final RateLimit SESSIONS = new RateLimit("speaking-session", 6, 40);
    private static final RateLimit TICKETS = new RateLimit("speaking-ticket", 20, 400);
    private static final Duration LINK_TTL = Duration.ofHours(1);
    private static final List<SpeakingStatus> OPEN =
            List.of(SpeakingStatus.CREATED, SpeakingStatus.LIVE);

    private static final String ROOM_PATH = "/ws/speaking";

    static final int MAX_SECONDS = 15 * 60;
    static final int TRIAL_SECONDS = 4 * 60;

    ControlApi control;
    AiGate gate;
    SpeechGate speech;
    Side side;
    SpeakingSessionRepository sessions;
    SpeakingAnswerRepository answers;
    SpeakingGradingService gradings;
    SpeakingAnswerService single;
    ExaminerService examiners;
    SpeakingRoomService room;
    SpeakingQueueService queue;
    ContentApi content;
    BillingApi billing;
    IdentityApi identity;
    ObjectStorage storage;
    RateLimiter limiter;
    VoiceService voices;
    SpeakingMapper mapper;
    TransactionTemplate transaction;

    @Override
    public SpeakingSessionResponse start(UUID actorId, StartSpeakingRequest request) {
        limiter.check(SESSIONS, actorId);
        content.checkSpeakingSeal(actorId, request.testId());
        // Plans without the whole session have one part to try, once.
        boolean trial =
                billing.access(actorId, BillingApi.SPEAKING_LIVE)
                        .status()
                        .equals(FeatureAccess.LOCKED);
        return create(
                new SpeakingOrder(
                        actorId,
                        request.testId(),
                        request.sectionIds(),
                        request.mode(),
                        request.examinerId(),
                        request.voice(),
                        request.room(),
                        null),
                trial ? BillingApi.SPEAKING_TRIAL : BillingApi.SPEAKING_LIVE);
    }

    @Override
    public SpeakingSessionResponse open(SpeakingOrder order) {
        return create(order, null);
    }

    private SpeakingSessionResponse create(SpeakingOrder order, String feature) {
        // Before the transaction: the list may have to come from ai-service.
        if (order.voice() != null) voices.require(order.voice());
        try {
            return transaction.execute(status -> save(order, feature));
        } catch (DataIntegrityViolationException e) {
            // Somebody pressed twice: the unique index let one of them in.
            throw new ApiException(SpeakingError.SPEAKING_RUNNING, null);
        }
    }

    private SpeakingSessionResponse save(SpeakingOrder order, String feature) {
        requireSwitchedOn(order.userId());
        requireSpeech();
        // Asked before a use is taken, so that nobody waits for a place that cannot come.
        if (BillingApi.SPEAKING_TRIAL.equals(feature) && speech.trials().isEmpty())
            throw new ApiException(SpeakingError.SPEAKING_UNAVAILABLE, null);
        var outline = content.outline(order.testId());
        if (!outline.open()) throw new ApiException(PracticeError.TEST_NOT_OPEN, null);
        var exam = ExamCode.valueOf(outline.examCode());
        var parts = parts(outline, exam, order.sectionIds());
        boolean trial = BillingApi.SPEAKING_TRIAL.equals(feature);
        if (trial && parts.size() > 1) throw new ApiException(SpeakingError.TRIAL_ONE_PART, null);
        var examiner =
                order.examinerId() == null
                        ? null
                        : examiners.usable(order.userId(), order.examinerId());
        leaveOpenOne(order.userId());

        var session = new SpeakingSession();
        session.setUserId(order.userId());
        session.setTestId(order.testId());
        session.setAttemptSectionId(order.attemptSectionId());
        session.setSectionIds(parts);
        session.setExamCode(exam);
        session.setMode(order.mode());
        session.setExaminerId(order.examinerId());
        session.setVoice(voice(order, examiner));
        if (order.room() != null) session.setRoom(order.room());
        session.setMaxSeconds(trial ? TRIAL_SECONDS : MAX_SECONDS);
        session.setFeatureCode(feature);
        // Written before the hold: billing's bulk updates may clear what is not flushed.
        sessions.saveAndFlush(session);
        // In this transaction, so a refused or lost request never keeps a use.
        if (feature != null) billing.hold(session.getId(), order.userId(), feature);
        return describe(sessions.findById(session.getId()).orElseThrow());
    }

    private static String voice(SpeakingOrder order, Examiner examiner) {
        if (order.voice() != null) return order.voice();
        return examiner == null ? VoicePolicy.DEFAULT : examiner.getVoice();
    }

    private static List<UUID> parts(TestOutline outline, ExamCode exam, List<UUID> wanted) {
        var speaking =
                outline.sections().stream()
                        .filter(section ->
                                section.skill().equals(Skill.SPEAKING.name())
                                        && RoomScriptPolicy.knows(exam, section.partCode()))
                        .map(TestOutline.Section::id)
                        .toList();
        var chosen =
                wanted == null || wanted.isEmpty()
                        ? speaking
                        : speaking.stream().filter(wanted::contains).toList();
        if (chosen.isEmpty() || wanted != null && !new HashSet<>(chosen).containsAll(wanted))
            throw new ApiException(SpeakingError.NO_SPEAKING_PART, null);
        return chosen;
    }

    /** One room for each learner. A session that was never entered makes way. */
    private void leaveOpenOne(UUID userId) {
        queue.lock();
        var open = sessions.findLockedByUserIdAndStatusIn(userId, OPEN).orElse(null);
        if (open == null) return;
        if (open.getStatus() == SpeakingStatus.LIVE)
            throw new ApiException(
                    SpeakingError.SPEAKING_RUNNING, Map.of("sessionId", open.getId()));
        room.end(open.getId(), EndReason.EXPIRED, null);
    }

    // Not @Transactional: whether the room is open may have to be asked elsewhere.
    @Override
    public SpeakingQueueResponse queue(UUID actorId, UUID sessionId, boolean usePass) {
        limiter.check(TICKETS, actorId);
        var asked = mine(actorId, sessionId);
        checkSeal(asked);
        requireNotEntered(asked);
        requireSwitchedOn(actorId);
        requireSpeech();
        return transaction.execute(status -> {
            queue.lock();
            requireNotEntered(locked(actorId, sessionId));
            queue.join(sessionId, actorId, Instant.now());
            room.moveQueue(Instant.now());
            if (usePass) {
                // Only now, as a pass is no use to somebody who gets a place at once.
                queue.usePass(sessionId);
                room.moveQueue(Instant.now());
            }
            return Optional.ofNullable(queue.mine(actorId))
                    .orElseThrow(() -> new ApiException(SpeakingError.SPEAKING_UNAVAILABLE, null));
        });
    }

    /** Whoever is inside comes back with a ticket alone, even after a switch was turned. */
    private static void requireNotEntered(SpeakingSession session) {
        requireOpen(session);
        if (session.getStatus() == SpeakingStatus.LIVE)
            throw new ApiException(
                    SpeakingError.SPEAKING_RUNNING, Map.of("sessionId", session.getId()));
    }

    // Not @Transactional: asking the auth service must not hold a DB connection.
    @Override
    public RoomTicketResponse ticket(UUID actorId, UUID sessionId, String login) {
        limiter.check(TICKETS, actorId);
        var asked = mine(actorId, sessionId);
        requireOpen(asked);
        checkSeal(asked);
        // Whoever is already inside may come back after a lost connection.
        if (asked.getStatus() == SpeakingStatus.CREATED) {
            requireSwitchedOn(actorId);
            requireSpeech();
        }
        String loginId = identity.loginId(login);
        String ticket = RoomTicketPolicy.create();
        var expiresAt = Instant.now().plus(RoomTicketPolicy.LIFETIME);
        String room =
                transaction.execute(status -> {
                    queue.lock();
                    var session = locked(actorId, sessionId);
                    requireOpen(session);
                    if (session.getStatus() == SpeakingStatus.CREATED)
                        queue.keepPlace(sessionId, expiresAt);
                    session.setTicketHash(RoomTicketPolicy.hash(ticket));
                    session.setTicketExpiresAt(expiresAt);
                    session.setLoginId(loginId);
                    return session.getStatus() == SpeakingStatus.LIVE
                            ? session.getSide()
                            : side.serving();
                });
        return new RoomTicketResponse(
                ticket, room == null ? ROOM_PATH : ROOM_PATH + "/" + room, expiresAt);
    }

    /** A session of an exam shows nothing before its turn comes, and others show the questions. */
    private void checkSeal(SpeakingSession session) {
        if (session.getAttemptSectionId() == null)
            content.checkSpeakingSeal(session.getUserId(), session.getTestId());
    }

    private void requireSwitchedOn(UUID userId) {
        if (!gate.accepting() || !control.open(ControlApi.SPEAKING_ROOM, userId))
            throw new ApiException(SpeakingError.SPEAKING_UNAVAILABLE, null);
    }

    /** Only for a room that is not open yet: a grade needs no speech. */
    private void requireSpeech() {
        if (speech.rooms().isEmpty())
            throw new ApiException(SpeakingError.SPEAKING_UNAVAILABLE, null);
    }

    private static void requireOpen(SpeakingSession session) {
        if (!session.getStatus().open()) throw new ApiException(SpeakingError.SESSION_OVER, null);
    }

    @Override
    @Transactional
    public void cancel(UUID actorId, UUID sessionId) {
        queue.lock();
        var session = locked(actorId, sessionId);
        // The room itself ends a session that somebody has entered.
        if (session.getStatus() == SpeakingStatus.CREATED)
            room.end(sessionId, EndReason.EXPIRED, null);
    }

    @Override
    @Transactional(readOnly = true)
    public SpeakingSessionResponse get(UUID actorId, UUID sessionId) {
        var session = mine(actorId, sessionId);
        checkSeal(session);
        return describe(session);
    }

    private SpeakingSessionResponse describe(SpeakingSession session) {
        // The test may have gone with the account of whoever made it.
        var speaking =
                content.exists(session.getTestId())
                        ? content.outline(session.getTestId()).sections().stream()
                                .filter(section -> section.skill().equals(Skill.SPEAKING.name()))
                                .toList()
                        : List.<TestOutline.Section>of();
        var given = answers.findBySessionIdOrderByTurn(session.getId());
        var grading = gradings.latest(List.of(session.getId())).get(session.getId());
        var feedback =
                grading == null || grading.getAnswers() == null
                        ? Map.<Integer, AnswerFeedback>of()
                        : grading.getAnswers().stream()
                                .collect(Collectors.toMap(AnswerFeedback::turn, item -> item));
        return mapper.toResponse(
                session,
                content.titles(List.of(session.getTestId())).get(session.getTestId()),
                speaking.stream()
                        .filter(section -> session.getSectionIds().contains(section.id()))
                        .map(TestOutline.Section::partCode)
                        .toList(),
                session.getSectionIds().size() == speaking.size(),
                examiner(session),
                described(session, given, feedback),
                grading == null ? null : SpeechMeasurePolicy.measure(given),
                grading == null ? null : gradings.toResponse(session, grading, given));
    }

    private List<SpeakingSessionResponse.Answer> described(
            SpeakingSession session,
            List<SpeakingAnswer> given,
            Map<Integer, AnswerFeedback> feedback) {
        var asked = new HashMap<String, Integer>();
        var described = new ArrayList<SpeakingSessionResponse.Answer>();
        for (var answer : given) {
            // A question that the examiner made up has the time of the one before.
            int number =
                    asked.merge(answer.getPartCode(), answer.isFollowUp() ? 0 : 1, Integer::sum);
            described.add(
                    mapper.toResponse(
                            answer,
                            answer.getRecordingKey() == null
                                    ? null
                                    : storage.presignRead(answer.getRecordingKey(), LINK_TTL),
                            RoomScriptPolicy.answerSeconds(
                                    session.getExamCode(),
                                    session.getMode(),
                                    answer.getPartCode(),
                                    number <= 1),
                            answer.getPhrases() == null
                                    ? null
                                    : SpeechMeasurePolicy.measure(answer.getPhrases()),
                            feedback.get(answer.getTurn())));
        }
        return described;
    }

    private ExaminerResponse examiner(SpeakingSession session) {
        return session.getExaminerId() == null
                ? null
                : examiners.describe(session.getUserId(), session.getExaminerId()).orElse(null);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<SpeakingSummaryResponse> list(UUID actorId, ListSpeakingRequest request) {
        var page =
                sessions.findByUserIdAndAttemptSectionIdIsNullOrderByIdDesc(
                        actorId, PageRequest.of(request.page(), request.size()));
        var titles =
                content.titles(page.getContent().stream().map(SpeakingSession::getTestId).toList());
        var graded =
                gradings.latest(page.getContent().stream().map(SpeakingSession::getId).toList());
        return page.map(session ->
                mapper.toSummary(
                        session,
                        titles.get(session.getTestId()),
                        graded.get(session.getId()),
                        SpeakingRubricPolicy.of(session.getExamCode()).getMax()));
    }

    @Override
    @Transactional
    public SpeakingSessionResponse grade(UUID actorId, UUID sessionId) {
        requireSwitchedOn(actorId);
        var session = locked(actorId, sessionId);
        var last = gradings.latest(List.of(sessionId)).get(sessionId);
        // The use was settled when the session ended, so asking again is free.
        if (last == null) throw new ApiException(SpeakingError.NOTHING_TO_GRADE, null);
        if (last.getStatus() == GradingStatus.FAILED) {
            limiter.check(SESSIONS, actorId);
            gradings.request(session);
        } else if (gradings.lacksAnswers(last)) {
            limiter.check(SESSIONS, actorId);
            gradings.requestAnswers(last);
        }
        return describe(session);
    }

    // Not @Transactional: storage is slow, and what fails is found again by the retention job.
    @Override
    public void deleteRecordings(UUID actorId, UUID sessionId) {
        requireOver(mine(actorId, sessionId));
        for (var answer : answers.findBySessionIdOrderByTurn(sessionId)) {
            if (answer.getRecordingKey() == null) continue;
            // The object first: a row without an object can be repeated, the other way cannot.
            storage.delete(answer.getRecordingKey());
            answer.forgetRecording();
            answers.save(answer);
        }
        single.deleteRecordings(sessionId);
    }

    private static void requireOver(SpeakingSession session) {
        if (session.getStatus().open())
            throw new ApiException(SpeakingError.SPEAKING_RUNNING, null);
    }

    private SpeakingSession mine(UUID actorId, UUID sessionId) {
        return sessions.findByIdAndUserId(sessionId, actorId)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    private SpeakingSession locked(UUID actorId, UUID sessionId) {
        return sessions.findLockedByIdAndUserId(sessionId, actorId)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }
}
