package com.bandup.modules.practice.speaking.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ai.SpeechAccount;
import com.bandup.infrastructure.ai.SpeechGate;
import com.bandup.infrastructure.side.Side;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.billing.api.dto.FeatureAccess;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.practice.event.SpeakingFinishedEvent;
import com.bandup.modules.practice.speaking.dto.request.RoomAnswerRequest;
import com.bandup.modules.practice.speaking.dto.response.RoomPlanResponse;
import com.bandup.modules.practice.speaking.entity.SpeakingAnswer;
import com.bandup.modules.practice.speaking.entity.SpeakingSession;
import com.bandup.modules.practice.speaking.enumType.EndReason;
import com.bandup.modules.practice.speaking.enumType.SpeakingStatus;
import com.bandup.modules.practice.speaking.exception.SpeakingError;
import com.bandup.modules.practice.speaking.mapper.SpeakingMapper;
import com.bandup.modules.practice.speaking.policy.RoomScriptPolicy;
import com.bandup.modules.practice.speaking.policy.RoomTicketPolicy;
import com.bandup.modules.practice.speaking.repository.SpeakingAnswerRepository;
import com.bandup.modules.practice.speaking.repository.SpeakingSessionRepository;
import com.bandup.modules.practice.speaking.service.SpeakingGradingService;
import com.bandup.modules.practice.speaking.service.SpeakingQueueService;
import com.bandup.modules.practice.speaking.service.SpeakingRoomService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingRoomServiceImpl implements SpeakingRoomService {
    static final Duration RECORDING_AGE = Duration.ofDays(30);
    private static final Duration UPLOAD_TTL = Duration.ofMinutes(10);

    /** To choose a microphone, and to come back to an open tab. */
    private static final Duration UNUSED_AGE = Duration.ofMinutes(30);

    /** The longest session, the wait before it starts, and the retries of ai-service after it. */
    private static final Duration LIVE_AGE = Duration.ofMinutes(25);

    SpeakingSessionRepository sessions;
    SpeakingAnswerRepository answers;
    SpeakingGradingService gradings;
    SpeakingQueueService queue;
    RoomScriptPolicy scripts;
    SpeechGate speech;
    Side side;
    SpeakingMapper mapper;
    ContentApi content;
    IdentityApi identity;
    BillingApi billing;
    ObjectStorage storage;
    TransactionTemplate transaction;
    ApplicationEventPublisher events;

    @Override
    @Transactional
    public RoomPlanResponse exchange(String ticket, String at) {
        queue.lock();
        var session = sessions.findLockedByTicketHash(RoomTicketPolicy.hash(ticket)).orElse(null);
        if (session == null) throw new ApiException(SpeakingError.TICKET_INVALID, null);
        boolean resumed = session.getStatus() == SpeakingStatus.LIVE;
        // Before anything changes: the room goes on where it is, and a new ticket leads there.
        if (at != null && !at.equals(resumed ? session.getSide() : side.serving()))
            throw new ApiException(SpeakingError.WRONG_SIDE, null);
        boolean late = session.getTicketExpiresAt().isBefore(Instant.now());
        session.setTicketHash(null);
        session.setTicketExpiresAt(null);
        if (late) throw new ApiException(SpeakingError.TICKET_INVALID, null);
        boolean trial = BillingApi.SPEAKING_TRIAL.equals(session.getFeatureCode());
        var accounts = trial ? speech.trials() : speech.rooms();
        if (!resumed) {
            // ai-service only knows its own rooms, and takes the free key whenever it may.
            if (sessions.existsByStatusAndFreeKeyTrue(SpeakingStatus.LIVE))
                accounts = accounts.stream().filter(key -> key != SpeechAccount.FREE).toList();
            session.setFreeKey(accounts.contains(SpeechAccount.FREE));
            session.setSide(at);
            session.setStatus(SpeakingStatus.LIVE);
            session.setStartedAt(Instant.now());
            queue.enter(session.getId(), session.getStartedAt());
        }
        var paper = content.paper(session.getTestId(), Set.copyOf(session.getSectionIds()));
        return scripts.plan(session, paper, resumed, accounts);
    }

    // Not @Transactional: asking the auth service must not hold a DB connection.
    @Override
    public boolean allowed(UUID sessionId) {
        var session = found(sessionId);
        if (session.getStatus() != SpeakingStatus.LIVE) return false;
        queue.confirm(sessionId);
        if (!identity.loginActive(session.getUserId(), session.getLoginId())) return false;
        // The use is held, so a used up plan is fine. One without the feature is not.
        return session.getFeatureCode() == null
                || !billing.access(session.getUserId(), session.getFeatureCode())
                        .status()
                        .equals(FeatureAccess.LOCKED);
    }

    @Override
    public String recordingUrl(UUID sessionId, int turn) {
        found(sessionId);
        return storage.presignInternalWrite(recordingKey(sessionId, turn), UPLOAD_TTL);
    }

    /** The same for every try, so that a repeated upload leaves nothing behind. */
    private static String recordingKey(UUID sessionId, int turn) {
        String name = "speaking-recording:" + sessionId + ":" + turn;
        return ObjectStorage.keyOf(
                "speaking-recording",
                UUID.nameUUIDFromBytes(name.getBytes(StandardCharsets.UTF_8)));
    }

    @Override
    @Transactional
    public void answer(UUID sessionId, RoomAnswerRequest request) {
        // Before the session is locked, as everywhere.
        queue.confirm(sessionId);
        // Locked, so that the end of the session sees every answer that came before it.
        var session =
                sessions.findLockedById(sessionId).orElseThrow(SpeakingRoomServiceImpl::unknown);
        if (answers.findBySessionIdAndTurn(sessionId, request.turn()).isPresent()) return;
        var answer = new SpeakingAnswer();
        answer.setSession(session);
        answer.setTurn(request.turn());
        answer.setPartCode(request.part());
        answer.setQuestionId(request.questionId());
        answer.setFollowUp(request.followUp());
        answer.setQuestion(request.question());
        answer.setSeconds(request.seconds());
        answer.setPhrases(mapper.toEntities(request.phrases()));
        if (request.recorded()) {
            answer.setRecordingKey(recordingKey(sessionId, request.turn()));
            answer.setRecordingExpiresAt(Instant.now().plus(RECORDING_AGE));
        }
        answers.save(answer);
    }

    @Override
    @Transactional
    public void end(UUID sessionId, EndReason reason, Integer seconds) {
        var now = Instant.now();
        queue.lock();
        var session =
                sessions.findLockedById(sessionId).orElseThrow(SpeakingRoomServiceImpl::unknown);
        if (!session.getStatus().open()) return;
        if (reason == EndReason.BUSY && queue.putBack(sessionId, now)) session.comeBackLater();
        else {
            close(session, reason, seconds);
            queue.leave(sessionId, reason);
        }
        moveQueue(now);
    }

    @Override
    @Transactional
    public void moveQueue(Instant now) {
        for (UUID id : queue.advance(now))
            sessions.findLockedById(id)
                    .filter(session -> session.getStatus().open())
                    .ifPresent(session -> close(session, EndReason.EXPIRED, null));
    }

    private void close(SpeakingSession session, EndReason reason, Integer seconds) {
        var sessionId = session.getId();
        session.close(reason, seconds, Instant.now());
        boolean said =
                answers.findBySessionIdOrderByTurn(sessionId).stream()
                        .anyMatch(SpeakingAnswer::spoken);
        boolean counts = session.getStatus() == SpeakingStatus.ENDED && said;
        // Written before the use is settled: billing's bulk updates may clear what is not flushed.
        sessions.saveAndFlush(session);
        settle(session, counts);
        log.info("Speaking session {} is over: {}, counts: {}", sessionId, reason, counts);
        if (counts) gradings.request(session);
        else
            events.publishEvent(
                    new SpeakingFinishedEvent(
                            sessionId, session.getUserId(), session.getAttemptSectionId(), false));
    }

    private void settle(SpeakingSession session, boolean counts) {
        if (session.getFeatureCode() == null) return;
        if (counts) billing.commit(session.getId());
        else billing.release(session.getId());
    }

    @Override
    @Transactional
    public void endOf(UUID userId) {
        queue.lock();
        sessions.findLockedByUserIdAndStatusIn(
                        userId, List.of(SpeakingStatus.CREATED, SpeakingStatus.LIVE))
                .ifPresent(session -> end(session.getId(), EndReason.REVOKED, null));
    }

    @Override
    public void endForgotten() {
        var now = Instant.now();
        for (UUID id : sessions.findForgotten(now.minus(UNUSED_AGE), now.minus(LIVE_AGE)))
            // Each on its own, so that one that cannot end does not hold up the others.
            try {
                transaction.executeWithoutResult(status -> end(id, EndReason.EXPIRED, null));
            } catch (RuntimeException e) {
                log.warn("Session {} cannot end: {}", id, e.getClass().getSimpleName());
            }
    }

    private SpeakingSession found(UUID sessionId) {
        return sessions.findById(sessionId).orElseThrow(SpeakingRoomServiceImpl::unknown);
    }

    private static ApiException unknown() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
