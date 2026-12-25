package com.bandup.modules.content.lesson.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.UploadPolicy;
import com.bandup.modules.content.catalog.dto.response.UploadResponse;
import com.bandup.modules.content.lesson.dto.request.CreateLessonRequest;
import com.bandup.modules.content.lesson.dto.request.CreateLessonUploadRequest;
import com.bandup.modules.content.lesson.dto.request.ListLessonsRequest;
import com.bandup.modules.content.lesson.dto.request.UpdateLessonRequest;
import com.bandup.modules.content.lesson.dto.response.LessonResponse;
import com.bandup.modules.content.lesson.entity.Lesson;
import com.bandup.modules.content.lesson.enumType.LessonFileKind;
import com.bandup.modules.content.lesson.enumType.LessonStatus;
import com.bandup.modules.content.lesson.enumType.TranscriptStatus;
import com.bandup.modules.content.lesson.exception.LessonError;
import com.bandup.modules.content.lesson.job.TranscriptDraftJob;
import com.bandup.modules.content.lesson.mapper.LessonMapper;
import com.bandup.modules.content.lesson.repository.LessonRepository;
import com.bandup.modules.content.lesson.service.LessonService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.scheduling.JobScheduler;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Consumer;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class LessonServiceImpl implements LessonService {
    private static final int MEGABYTE = 1 << 20;
    private static final Map<LessonFileKind, UploadPolicy> UPLOADS =
            Map.of(
                    LessonFileKind.VIDEO,
                    new UploadPolicy("lesson-video", Set.of("video/mp4"), 100 * MEGABYTE),
                    LessonFileKind.AUDIO,
                    new UploadPolicy(
                            "lesson-audio", Set.of("audio/mpeg", "audio/mp4"), 50 * MEGABYTE),
                    LessonFileKind.POSTER,
                    new UploadPolicy(
                            "lesson-poster",
                            Set.of("image/png", "image/jpeg", "image/webp"),
                            5 * MEGABYTE));

    /** Room for a batch of about forty lessons, each with a file and a picture. */
    private static final RateLimit UPLOAD_LIMIT = new RateLimit("content-lesson-upload", 30, 200);

    private static final RateLimit DRAFT_LIMIT = new RateLimit("content-lesson-draft", 20, 100);
    private static final Duration READ_TTL = Duration.ofHours(1);

    LessonRepository lessons;
    ObjectStorage storage;
    AiServiceAdapter ai;
    RateLimiter limiter;
    JobScheduler jobs;
    LessonMapper mapper;
    TransactionTemplate transaction;

    @Override
    public Page<LessonResponse> list(ListLessonsRequest request) {
        return lessons.findManaged(request.status(), PageRequest.of(request.page(), request.size()))
                .map(this::response);
    }

    @Override
    public UploadResponse createUpload(UUID actorId, CreateLessonUploadRequest request) {
        limiter.check(UPLOAD_LIMIT, actorId);
        return mapper.toResponse(
                storage.presignUpload(UPLOADS.get(request.kind()), actorId, request.contentType()));
    }

    @Override
    public LessonResponse create(UUID actorId, CreateLessonRequest request) {
        requireStorable(request.title(), request.sourceName(), request.sourceUrl());
        List<String> stored = new ArrayList<>();
        UUID id;
        try {
            // Outside a transaction: copying a file can take seconds.
            var kind = LessonFileKind.valueOf(request.mediaKind().name());
            String media = promote(kind, actorId, request.mediaUploadKey(), stored);
            String poster =
                    request.posterUploadKey() == null
                            ? null
                            : promote(
                                    LessonFileKind.POSTER,
                                    actorId,
                                    request.posterUploadKey(),
                                    stored);
            id = lessons.save(mapper.toEntity(request, actorId, media, poster)).getId();
        } catch (RuntimeException e) {
            deleteUnused(stored);
            throw e;
        }
        return get(id);
    }

    private String promote(LessonFileKind kind, UUID actorId, String key, List<String> stored) {
        stored.add(storage.promote(UPLOADS.get(kind), actorId, key).key());
        return stored.getLast();
    }

    private void deleteUnused(List<String> keys) {
        try {
            // A save can fail for its caller and still have been written.
            if (keys.isEmpty() || lessons.existsByMediaObjectKey(keys.getFirst())) return;
            keys.forEach(storage::delete);
        } catch (RuntimeException e) {
            // An orphan only costs space; the first error is the one to report.
            log.warn("Could not delete an unused lesson file: {}", e.getClass().getName());
        }
    }

    @Override
    public LessonResponse get(UUID lessonId) {
        return response(find(lessonId));
    }

    @Override
    public LessonResponse update(UUID lessonId, UpdateLessonRequest request) {
        requireStorable(request.title(), request.sourceName(), request.sourceUrl());
        return response(
                change(
                        lessonId,
                        lesson -> {
                            requireNotPublished(lesson);
                            mapper.update(lesson, request);
                            lesson.setTranscriptStatus(TranscriptStatus.IDLE);
                        }));
    }

    @Override
    public LessonResponse draftTranscript(UUID actorId, UUID lessonId) {
        var lesson =
                change(
                        lessonId,
                        found -> {
                            requireNotPublished(found);
                            if (!ai.configured())
                                throw new ApiException(LessonError.DRAFTING_UNAVAILABLE, null);
                            limiter.check(DRAFT_LIMIT, actorId);
                            found.setTranscriptStatus(TranscriptStatus.DRAFTING);
                        });
        // After the commit, or the job could start before the lesson says DRAFTING. If this is
        // lost, TranscriptDraftTimeoutJob ends the draft.
        UUID draftId = TranscriptDraftJob.draftId(lesson);
        jobs.<TranscriptDraftJob>enqueue(draftId, job -> job.run(lessonId, draftId, actorId));
        return response(lesson);
    }

    @Override
    public LessonResponse publish(UUID lessonId) {
        return response(
                change(
                        lessonId,
                        lesson -> {
                            requireNotPublished(lesson);
                            if (lesson.getTranscript().isBlank())
                                throw new ApiException(LessonError.LESSON_INCOMPLETE, null);
                            lesson.setStatus(LessonStatus.PUBLISHED);
                            lesson.setPublishedAt(Instant.now());
                        }));
    }

    @Override
    public LessonResponse archive(UUID lessonId) {
        return response(change(lessonId, lesson -> lesson.setStatus(LessonStatus.ARCHIVED)));
    }

    /** One change at a time, and none while a draft is on its way. Returns what was stored. */
    private Lesson change(UUID lessonId, Consumer<Lesson> change) {
        transaction.executeWithoutResult(status -> {
            var lesson = lessons.findLockedById(lessonId).orElseThrow(LessonServiceImpl::notFound);
            if (lesson.getTranscriptStatus() == TranscriptStatus.DRAFTING)
                throw new ApiException(LessonError.LESSON_DRAFTING, null);
            change.accept(lesson);
        });
        return find(lessonId);
    }

    private Lesson find(UUID lessonId) {
        return lessons.findById(lessonId).orElseThrow(LessonServiceImpl::notFound);
    }

    private LessonResponse response(Lesson lesson) {
        return mapper.toResponse(lesson, key -> storage.presignRead(key, READ_TTL));
    }

    private static void requireNotPublished(Lesson lesson) {
        if (lesson.getStatus() == LessonStatus.PUBLISHED)
            throw new ApiException(LessonError.LESSON_PUBLISHED, null);
    }

    /** Postgres stores neither NUL nor half a surrogate pair. The request checks the transcript. */
    private static void requireStorable(String... texts) {
        for (String text : texts)
            if (!text.matches("[^\\x00\\p{Cs}]*"))
                throw new ApiException(CommonError.INVALID_REQUEST, null);
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
