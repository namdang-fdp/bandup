package com.bandup.modules.practice.speaking.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ai.AiGate;
import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.infrastructure.ai.SpeechAccount;
import com.bandup.infrastructure.ai.SpeechGate;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.side.Side;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.UploadPolicy;
import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.practice.event.SpeakingTryRequestedEvent;
import com.bandup.modules.practice.scoring.enumType.GradingStatus;
import com.bandup.modules.practice.speaking.dto.response.BetterVoiceResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingTriesResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingTryUploadResponse;
import com.bandup.modules.practice.speaking.entity.AnswerFeedback;
import com.bandup.modules.practice.speaking.entity.HeardTry;
import com.bandup.modules.practice.speaking.entity.SpeakingAnswer;
import com.bandup.modules.practice.speaking.entity.SpeakingGrading;
import com.bandup.modules.practice.speaking.entity.SpeakingSession;
import com.bandup.modules.practice.speaking.entity.SpeakingTry;
import com.bandup.modules.practice.speaking.entity.SpeakingTryWork;
import com.bandup.modules.practice.speaking.enumType.SpeakingStatus;
import com.bandup.modules.practice.speaking.exception.SpeakingError;
import com.bandup.modules.practice.speaking.job.SpeakingTryJob;
import com.bandup.modules.practice.speaking.mapper.SpeakingMapper;
import com.bandup.modules.practice.speaking.policy.SpeakingAnswerPolicy;
import com.bandup.modules.practice.speaking.policy.SpeechMeasurePolicy;
import com.bandup.modules.practice.speaking.repository.SpeakingAnswerRepository;
import com.bandup.modules.practice.speaking.repository.SpeakingSessionRepository;
import com.bandup.modules.practice.speaking.repository.SpeakingTryRepository;
import com.bandup.modules.practice.speaking.service.SpeakingAnswerService;
import com.bandup.modules.practice.speaking.service.SpeakingGradingService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.scheduling.JobScheduler;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@EnableConfigurationProperties(SpeakingAnswerPolicy.class)
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingAnswerServiceImpl implements SpeakingAnswerService {
    private static final RateLimit TRIES = new RateLimit("speaking-try", 10, 60);
    private static final RateLimit VOICES = new RateLimit("speaking-better-voice", 10, 100);

    /** Three minutes of WAV have 5.8 MB. */
    private static final UploadPolicy UPLOAD =
            new UploadPolicy("speaking-try", Set.of("audio/wav"), 8L * 1024 * 1024);

    private static final Duration LINK_TTL = Duration.ofHours(1);

    /** Longer than the work of ai-service. */
    private static final Duration READ_TIMEOUT = Duration.ofSeconds(55);

    // What ai-service accepts.
    private static final int MAX_QUESTION = 5000;
    private static final int MAX_FIRST = 10_000;

    /**
     * What ai-service reads and answers. Contract: ai-service/tests/contract/speaking-tries.json.
     */
    private record TextToRead(String text, String uploadUrl) {}

    private record Read(int sizeBytes) {}

    SpeakingSessionRepository sessions;
    SpeakingAnswerRepository answers;
    SpeakingTryRepository tries;
    SpeakingGradingService gradings;
    ControlApi control;
    AiGate gate;
    SpeechGate speech;
    Side side;
    AiServiceAdapter ai;
    ObjectStorage storage;
    RateLimiter limiter;
    SpeakingAnswerPolicy policy;
    SpeakingMapper mapper;
    JobScheduler jobs;
    ApplicationEventPublisher events;
    TransactionTemplate transaction;

    @Override
    @Transactional(readOnly = true)
    public SpeakingTriesResponse tries(UUID actorId, UUID sessionId) {
        var session = mine(actorId, sessionId);
        return new SpeakingTriesResponse(
                available(session),
                SpeakingAnswerPolicy.MAX_TRIES,
                tries.findByAnswerSessionIdOrderById(sessionId).stream()
                        .map(this::response)
                        .toList());
    }

    private SpeakingTriesResponse.Try response(SpeakingTry item) {
        return mapper.toResponse(
                item,
                item.getPhrases() == null ? null : SpeechMeasurePolicy.measure(item.getPhrases()),
                item.getRecordingKey() == null
                        ? null
                        : storage.presignRead(item.getRecordingKey(), LINK_TTL));
    }

    private boolean available(SpeakingSession session) {
        return gate.accepting()
                && control.open(ControlApi.SPEAKING_ROOM, session.getUserId())
                && !accounts(session).isEmpty();
    }

    /** The same share of the money as the session itself. */
    private List<SpeechAccount> accounts(SpeakingSession session) {
        var accounts =
                BillingApi.SPEAKING_TRIAL.equals(session.getFeatureCode())
                        ? speech.trials()
                        : speech.rooms();
        // Only on its own side does ai-service let a room and a try take turns with the free key.
        return sessions.existsByStatusAndFreeKeyTrueAndSideNot(SpeakingStatus.LIVE, side.serving())
                ? accounts.stream().filter(key -> key != SpeechAccount.FREE).toList()
                : accounts;
    }

    // Not @Transactional: storage must not hold a DB connection.
    @Override
    public SpeakingTryUploadResponse upload(UUID actorId, UUID sessionId, int turn) {
        var answer = answer(actorId, sessionId, turn);
        requireTry(answer);
        limiter.check(TRIES, actorId);
        return mapper.toTryUpload(
                storage.presignUpload(UPLOAD, actorId, UPLOAD.contentTypes().iterator().next()));
    }

    // Not @Transactional: storage must not hold a DB connection.
    @Override
    public SpeakingTriesResponse.Try send(
            UUID actorId, UUID sessionId, int turn, String uploadKey) {
        var answer = answer(actorId, sessionId, turn);
        var known = sent(answer.getId(), uploadId(uploadKey));
        if (known.isPresent()) return response(known.get());
        requireTry(answer);
        // Checks whose upload it is.
        var recording = storage.promote(UPLOAD, actorId, uploadKey);
        SpeakingTry saved;
        try {
            saved =
                    transaction.execute(
                            status -> save(actorId, sessionId, answer, uploadKey, recording.key()));
        } catch (RuntimeException e) {
            discard(recording.key());
            throw e;
        }
        if (!recording.key().equals(saved.getRecordingKey())) discard(recording.key());
        return response(saved);
    }

    private SpeakingTry save(
            UUID actorId, UUID sessionId, SpeakingAnswer answer, String uploadKey, String key) {
        // Locked, so that of two that come at once the second sees the first.
        sessions.findLockedByIdAndUserId(sessionId, actorId)
                .orElseThrow(SpeakingAnswerServiceImpl::unknown);
        var uploadId = uploadId(uploadKey);
        var known = sent(answer.getId(), uploadId);
        if (known.isPresent()) return known.get();
        requireLeft(answer.getId());
        var item = new SpeakingTry();
        item.setAnswer(answer);
        item.setUploadId(uploadId);
        item.setRecordingKey(key);
        item.setRecordingExpiresAt(now().plus(SpeakingRoomServiceImpl.RECORDING_AGE));
        tries.saveAndFlush(item);
        events.publishEvent(new SpeakingTryRequestedEvent(item.getId()));
        return item;
    }

    /** The try that this upload made already, or the one of another tab that is still waiting. */
    private Optional<SpeakingTry> sent(UUID answerId, UUID uploadId) {
        return tries.findByAnswerIdOrderById(answerId).stream()
                .filter(item ->
                        item.getUploadId().equals(uploadId)
                                || item.getStatus() == GradingStatus.QUEUED)
                .findFirst();
    }

    /** The last part of the key is random. Storage checks the rest. */
    private static UUID uploadId(String uploadKey) {
        try {
            return UUID.fromString(uploadKey.substring(uploadKey.lastIndexOf('/') + 1));
        } catch (IllegalArgumentException e) {
            throw new ApiException(CommonError.FORBIDDEN, null);
        }
    }

    private void requireTry(SpeakingAnswer answer) {
        requireGraded(answer.getSession());
        requireLeft(answer.getId());
        if (!available(answer.getSession()))
            throw new ApiException(SpeakingError.SPEAKING_UNAVAILABLE, null);
    }

    private void requireLeft(UUID answerId) {
        long used =
                tries.findByAnswerIdOrderById(answerId).stream()
                        .filter(item -> item.getStatus() != GradingStatus.FAILED)
                        .count();
        if (used >= SpeakingAnswerPolicy.MAX_TRIES)
            throw new ApiException(SpeakingError.NO_TRIES_LEFT, null);
    }

    private SpeakingGrading requireGraded(SpeakingSession session) {
        return grading(session)
                .filter(grading -> grading.getStatus() == GradingStatus.SUCCEEDED)
                .orElseThrow(() -> new ApiException(SpeakingError.NOT_GRADED, null));
    }

    private Optional<SpeakingGrading> grading(SpeakingSession session) {
        return Optional.ofNullable(gradings.latest(List.of(session.getId())).get(session.getId()));
    }

    // Not @Transactional: Polly and storage must not hold a DB connection.
    @Override
    public BetterVoiceResponse betterVoice(UUID actorId, UUID sessionId, int turn) {
        var answer = answer(actorId, sessionId, turn);
        String better =
                feedback(requireGraded(answer.getSession()), turn)
                        .map(AnswerFeedback::better)
                        .filter(text -> !text.isBlank())
                        .orElseThrow(SpeakingAnswerServiceImpl::unknown);
        String key = answer.getBetterVoiceKey();
        if (key == null) key = read(actorId, answer, better);
        return new BetterVoiceResponse(storage.presignRead(key, LINK_TTL));
    }

    /** Two at once wait for the same call, because the ids are the same. */
    private String read(UUID actorId, SpeakingAnswer answer, String text) {
        if (!policy.readAloud() || !gate.accepting())
            throw new ApiException(SpeakingError.SPEAKING_UNAVAILABLE, null);
        limiter.check(VOICES, actorId);
        String key = ObjectStorage.keyOf("speaking-better", answer.getId());
        try {
            ai.postOrWait(
                    "/internal/v1/readings",
                    JobIds.stable("speaking-better-voice", answer.getId()),
                    actorId,
                    new TextToRead(
                            text, storage.presignInternalWrite(key, READ_TIMEOUT.multipliedBy(2))),
                    Read.class,
                    READ_TIMEOUT);
        } catch (AiUnavailableException | AiRefusedException e) {
            log.warn("The better version of {} was not read: {}", answer.getId(), e.getMessage());
            throw new ApiException(SpeakingError.SPEAKING_UNAVAILABLE, null);
        }
        // The account may have been deleted in between.
        if (answers.keepBetterVoice(answer.getId(), key) == 0) {
            discard(key);
            throw unknown();
        }
        return key;
    }

    private static Optional<AnswerFeedback> feedback(SpeakingGrading grading, int turn) {
        return Optional.ofNullable(grading.getAnswers()).stream()
                .flatMap(List::stream)
                .filter(item -> item.turn() == turn)
                .findFirst();
    }

    @Override
    public void enqueue(UUID tryId) {
        jobs.<SpeakingTryJob>enqueue(
                JobIds.stable(SpeakingTryJob.KIND, tryId), job -> job.run(tryId));
    }

    @Override
    @Transactional
    public Optional<SpeakingTryWork> prepare(UUID tryId) {
        var item = waiting(tryId).orElse(null);
        if (item == null) return Optional.empty();
        var answer = item.getAnswer();
        var accounts = accounts(answer.getSession());
        var grading = grading(answer.getSession()).orElse(null);
        if (item.getRecordingKey() == null || grading == null || accounts.isEmpty()) {
            end(item, item.getRecordingKey() == null ? "RECORDING_GONE" : "SPEECH_OFF");
            return Optional.empty();
        }
        return Optional.of(
                new SpeakingTryWork(
                        answer.getSession().getUserId(),
                        new SpeakingTryWork.Input(
                                cut(answer.getQuestion(), MAX_QUESTION),
                                cut(answer.text(), MAX_FIRST),
                                feedback(grading, answer.getTurn())
                                        .map(AnswerFeedback::next)
                                        .orElse(List.of()),
                                grading.getLanguage(),
                                storage.presignInternalRead(item.getRecordingKey(), LINK_TTL),
                                accounts)));
    }

    private static String cut(String text, int length) {
        return text.length() <= length ? text : text.substring(0, length);
    }

    /** Empty as well when the account is gone. */
    private Optional<SpeakingTry> waiting(UUID tryId) {
        return tries.findLockedById(tryId).filter(item -> item.getStatus() == GradingStatus.QUEUED);
    }

    @Override
    @Transactional
    public void succeed(UUID tryId, String model, HeardTry heard) {
        var item = waiting(tryId).orElse(null);
        if (item == null) return;
        if (heard.phrases() == null || heard.seconds() == null) {
            end(item, "INVALID_ANSWER");
            return;
        }
        item.setStatus(GradingStatus.SUCCEEDED);
        item.setModel(model);
        item.setPromptVersion(heard.promptVersion());
        item.setSeconds(heard.seconds());
        item.setPhrases(heard.phrases());
        if (heard.comparison() != null) {
            item.setImproved(heard.comparison().improved());
            item.setMissing(heard.comparison().missing());
        }
        item.setCompletedAt(now());
    }

    @Override
    @Transactional
    public void fail(UUID tryId, String reason) {
        waiting(tryId).ifPresent(item -> end(item, reason));
    }

    private static void end(SpeakingTry item, String reason) {
        item.setStatus(GradingStatus.FAILED);
        item.setError(reason);
        item.setCompletedAt(now());
        // Nobody can hear it any more, so the next run of the retention job deletes it.
        if (item.getRecordingKey() != null) item.setRecordingExpiresAt(now());
    }

    // Not @Transactional: storage is slow, and what fails is found again by the retention job.
    @Override
    public void deleteRecordings(UUID sessionId) {
        for (var item : tries.findByAnswerSessionIdOrderById(sessionId)) {
            if (item.getRecordingKey() == null) continue;
            // The object first: a row without an object can be repeated, the other way cannot.
            storage.delete(item.getRecordingKey());
            tries.forgetRecording(item.getId());
        }
    }

    private void discard(String key) {
        try {
            storage.delete(key);
        } catch (RuntimeException e) {
            log.warn("Could not delete {}: {}", key, e.getClass().getSimpleName());
        }
    }

    private SpeakingSession mine(UUID actorId, UUID sessionId) {
        return sessions.findByIdAndUserId(sessionId, actorId)
                .orElseThrow(SpeakingAnswerServiceImpl::unknown);
    }

    private SpeakingAnswer answer(UUID actorId, UUID sessionId, int turn) {
        var session = mine(actorId, sessionId);
        var answer =
                answers.findBySessionIdAndTurn(sessionId, turn)
                        .orElseThrow(SpeakingAnswerServiceImpl::unknown);
        // Read outside a transaction, so what it points to has to be put in.
        answer.setSession(session);
        return answer;
    }

    private static ApiException unknown() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }

    /** As precise as Postgres stores it, so a reply equals what is read back later. */
    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MICROS);
    }
}
