package com.bandup.modules.practice.speaking.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.avatar.AvatarRefusedException;
import com.bandup.infrastructure.avatar.AvatarServiceAdapter;
import com.bandup.infrastructure.avatar.AvatarUnavailableException;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.UploadPolicy;
import com.bandup.modules.practice.event.ExaminerUploadedEvent;
import com.bandup.modules.practice.speaking.dto.request.CreateExaminerRequest;
import com.bandup.modules.practice.speaking.dto.request.SaveExaminerRequest;
import com.bandup.modules.practice.speaking.dto.response.ExaminerListResponse;
import com.bandup.modules.practice.speaking.dto.response.ExaminerResponse;
import com.bandup.modules.practice.speaking.dto.response.ExaminerUploadResponse;
import com.bandup.modules.practice.speaking.entity.Examiner;
import com.bandup.modules.practice.speaking.enumType.ExaminerStatus;
import com.bandup.modules.practice.speaking.exception.SpeakingError;
import com.bandup.modules.practice.speaking.job.ExaminerConversionJob;
import com.bandup.modules.practice.speaking.job.ExaminerPortraitJob;
import com.bandup.modules.practice.speaking.mapper.SpeakingMapper;
import com.bandup.modules.practice.speaking.repository.ExaminerRepository;
import com.bandup.modules.practice.speaking.service.ExaminerService;
import com.bandup.modules.practice.speaking.service.VoiceService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.scheduling.JobScheduler;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.stream.Stream;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ExaminerServiceImpl implements ExaminerService {
    static final int MAX_EXAMINERS = 5;
    private static final int PORTRAIT_TRIES = 3;
    private static final RateLimit CONVERSIONS = new RateLimit("speaking-examiner", 3, 10);

    /** Exports of Avaturn have about 13 MB. */
    private static final UploadPolicy UPLOAD =
            new UploadPolicy("examiner-source", Set.of("model/gltf-binary"), 50L * 1024 * 1024);

    private static final Duration LINK_TTL = Duration.ofHours(1);

    /** Longer than the wait for another conversion and the conversion itself. */
    private static final Duration CONVERSION_TTL = Duration.ofMinutes(15);

    ExaminerRepository examiners;
    VoiceService voices;
    AvatarServiceAdapter avatars;
    ObjectStorage storage;
    RateLimiter limiter;
    JobScheduler jobs;
    SpeakingMapper mapper;
    TransactionTemplate transaction;
    ApplicationEventPublisher events;

    @Override
    @Transactional(readOnly = true)
    public ExaminerListResponse list(UUID actorId) {
        var visible = examiners.findVisible(actorId);
        int mine = (int) visible.stream().filter(item -> item.getOwnerId().equals(actorId)).count();
        return new ExaminerListResponse(
                visible.stream().map(item -> response(actorId, item)).toList(),
                avatars.configured() ? Math.max(0, MAX_EXAMINERS - mine) : 0);
    }

    @Override
    public ExaminerUploadResponse upload(UUID actorId) {
        requireRoom(actorId);
        limiter.check(CONVERSIONS, actorId);
        return mapper.toResponse(
                storage.presignUpload(UPLOAD, actorId, UPLOAD.contentTypes().iterator().next()));
    }

    private void requireRoom(UUID actorId) {
        if (!avatars.configured()) throw new ApiException(SpeakingError.EXAMINER_UNAVAILABLE, null);
        if (examiners.countByOwnerId(actorId) >= MAX_EXAMINERS)
            throw new ApiException(SpeakingError.EXAMINER_LIMIT, null);
    }

    // Not @Transactional: storage must not hold a DB connection.
    @Override
    public ExaminerResponse create(UUID actorId, CreateExaminerRequest request) {
        voices.require(request.voice());
        requireRoom(actorId);
        var source = storage.promote(UPLOAD, actorId, request.uploadKey());
        try {
            return transaction.execute(status -> {
                var examiner = new Examiner();
                examiner.setOwnerId(actorId);
                examiner.setName(request.name());
                examiner.setVoice(request.voice());
                examiner.setSourceKey(source.key());
                examiners.saveAndFlush(examiner);
                events.publishEvent(new ExaminerUploadedEvent(examiner.getId()));
                return response(actorId, examiner);
            });
        } catch (RuntimeException e) {
            storage.delete(source.key());
            throw e;
        }
    }

    // Not @Transactional: the list of voices may have to come from ai-service.
    @Override
    public ExaminerResponse save(UUID actorId, UUID examinerId, SaveExaminerRequest request) {
        voices.require(request.voice());
        return transaction.execute(status -> {
            var examiner = mine(actorId, examinerId);
            examiner.setName(request.name());
            examiner.setVoice(request.voice());
            return response(actorId, examiner);
        });
    }

    @Override
    @Transactional
    public ExaminerResponse share(UUID actorId, UUID examinerId, boolean shared) {
        var examiner = mine(actorId, examinerId);
        if (shared) requireReady(examiner);
        examiner.setShared(shared);
        return response(actorId, examiner);
    }

    // Not @Transactional: the files go only after the row is gone for sure.
    @Override
    public void delete(UUID actorId, UUID examinerId) {
        var examiner = mine(actorId, examinerId);
        examiners.delete(examiner);
        Stream.of(examiner.getSourceKey(), examiner.getModelKey(), examiner.getPortraitKey())
                .filter(Objects::nonNull)
                .forEach(this::discard);
    }

    private void discard(String key) {
        try {
            storage.delete(key);
        } catch (RuntimeException e) {
            log.warn("Could not delete {}: {}", key, e.getClass().getSimpleName());
        }
    }

    private Examiner mine(UUID actorId, UUID examinerId) {
        return examiners
                .findByIdAndOwnerId(examinerId, actorId)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    @Override
    @Transactional(readOnly = true)
    public Examiner usable(UUID userId, UUID examinerId) {
        var examiner =
                examiners
                        .findById(examinerId)
                        .filter(item -> item.usableBy(userId))
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        requireReady(examiner);
        return examiner;
    }

    private static void requireReady(Examiner examiner) {
        if (examiner.getStatus() != ExaminerStatus.READY)
            throw new ApiException(SpeakingError.EXAMINER_NOT_READY, null);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<ExaminerResponse> describe(UUID userId, UUID examinerId) {
        return examiners
                .findById(examinerId)
                .filter(item -> item.usableBy(userId))
                .map(item -> response(userId, item));
    }

    private ExaminerResponse response(UUID userId, Examiner examiner) {
        return mapper.toResponse(
                examiner,
                examiner.getOwnerId().equals(userId),
                link(examiner.getModelKey()),
                link(examiner.getPortraitKey()));
    }

    private String link(String key) {
        return key == null ? null : storage.presignRead(key, LINK_TTL);
    }

    @Override
    public void enqueue(UUID examinerId) {
        jobs.<ExaminerConversionJob>enqueue(
                JobIds.stable(ExaminerConversionJob.KIND, examinerId), job -> job.run(examinerId));
    }

    // Not @Transactional: Blender takes seconds and storage may take longer.
    @Override
    public void convert(UUID examinerId) {
        var examiner = examiners.findById(examinerId).orElse(null);
        if (examiner == null || examiner.getStatus() != ExaminerStatus.CONVERTING) return;
        String model = ObjectStorage.keyOf("examiner", examinerId);
        long bytes;
        try {
            bytes =
                    avatars.convert(
                            examinerId,
                            examiner.getName(),
                            storage.presignInternalRead(examiner.getSourceKey(), CONVERSION_TTL),
                            storage.presignInternalWrite(model, CONVERSION_TTL));
        } catch (AvatarRefusedException e) {
            fail(examinerId, e.getMessage());
            return;
        }
        boolean kept =
                Boolean.TRUE.equals(
                        transaction.execute(status ->
                                finish(
                                        examinerId,
                                        item -> {
                                            item.setStatus(ExaminerStatus.READY);
                                            item.setModelKey(model);
                                            item.setModelBytes(bytes);
                                        })));
        discard(examiner.getSourceKey());
        // Deleted by its owner while Blender was busy.
        if (!kept) discard(model);
        else enqueuePortrait(examinerId, 0);
    }

    @Override
    public void enqueuePortraits() {
        if (!avatars.configured()) return;
        examiners
                .findAllById(
                        examiners.findIdsWithoutPortrait(
                                PORTRAIT_TRIES, Instant.now().minus(CONVERSION_TTL)))
                .forEach(item -> enqueuePortrait(item.getId(), item.getPortraitTries()));
    }

    /** One job for each try: the same id again would be taken for the same work. */
    private void enqueuePortrait(UUID examinerId, int tries) {
        jobs.<ExaminerPortraitJob>enqueue(
                JobIds.stable(ExaminerPortraitJob.KIND + "." + tries, examinerId),
                job -> job.run(examinerId));
    }

    // Not @Transactional: Blender takes seconds and storage may take longer.
    @Override
    public void portrait(UUID examinerId) {
        String model =
                transaction.execute(status -> {
                    var examiner = examiners.findLockedById(examinerId).orElse(null);
                    if (examiner == null
                            || examiner.getModelKey() == null
                            || examiner.getPortraitKey() != null) return null;
                    examiner.setPortraitTries(examiner.getPortraitTries() + 1);
                    return examiner.getModelKey();
                });
        if (model == null) return;
        String picture = ObjectStorage.keyOf("examiner-portrait", examinerId);
        try {
            avatars.portrait(
                    examinerId,
                    storage.presignInternalRead(model, CONVERSION_TTL),
                    storage.presignInternalWrite(picture, CONVERSION_TTL));
        } catch (AvatarRefusedException | AvatarUnavailableException e) {
            log.warn("No picture of {}: {}", examinerId, e.getMessage());
            return;
        }
        boolean kept =
                Boolean.TRUE.equals(
                        transaction.execute(status ->
                                examiners
                                        .findLockedById(examinerId)
                                        .map(examiner -> {
                                            examiner.setPortraitKey(picture);
                                            return true;
                                        })
                                        .orElse(false)));
        if (!kept) discard(picture);
    }

    @Override
    public void fail(UUID examinerId, String reason) {
        var examiner = examiners.findById(examinerId).orElse(null);
        if (examiner == null) return;
        String source = examiner.getSourceKey();
        boolean failed =
                Boolean.TRUE.equals(
                        transaction.execute(status ->
                                finish(
                                        examinerId,
                                        item -> {
                                            item.setStatus(ExaminerStatus.FAILED);
                                            item.setError(reason);
                                        })));
        if (failed && source != null) discard(source);
    }

    /** Of a result and a timeout the first one wins. */
    private boolean finish(UUID examinerId, Consumer<Examiner> change) {
        var examiner = examiners.findLockedById(examinerId).orElse(null);
        if (examiner == null || examiner.getStatus() != ExaminerStatus.CONVERTING) return false;
        change.accept(examiner);
        examiner.setSourceKey(null);
        return true;
    }
}
