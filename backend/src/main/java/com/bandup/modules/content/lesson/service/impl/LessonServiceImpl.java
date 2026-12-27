package com.bandup.modules.content.lesson.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ai.AiGate;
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
import com.bandup.modules.control.api.ControlApi;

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
import java.util.Objects;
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

    private static final RateLimit BULK_UPLOAD_LIMIT =
            new RateLimit("content-lesson-bulk-upload", 100, 1000);

    private static final RateLimit DRAFT_LIMIT = new RateLimit("content-lesson-draft", 20, 100);
    private static final Duration READ_TTL = Duration.ofHours(1);

    ControlApi control;
    AiGate gate;
    LessonRepository lessons;
    ObjectStorage storage;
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
    public UploadResponse createUpload(
            UUID actorId, boolean bulk, CreateLessonUploadRequest request) {
        limiter.check(bulk ? BULK_UPLOAD_LIMIT : UPLOAD_LIMIT, actorId);
        return mapper.toResponse(
                storage.presignUpload(UPLOADS.get(request.kind()), actorId, request.contentType()));
    }

    @Override
    public LessonResponse create(UUID actorId, CreateLessonRequest request) {
        return get(create(actorId, null, request));
    }

    @Override
    public void createFromIntake(UUID actorId, UUID itemId, CreateLessonRequest request) {
        if (!lessons.existsByIntakeItemId(itemId)) create(actorId, itemId, request);
    }

    private UUID create(UUID actorId, UUID itemId, CreateLessonRequest request) {
        List<String> stored = new ArrayList<>();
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
            return lessons.save(mapper.toEntity(request, actorId, itemId, media, poster)).getId();
        } catch (RuntimeException e) {
            deleteUnused(stored);
            throw e;
        }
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
        return response(
                change(
                        lessonId,
                        lesson -> {
                            requireNotPublished(lesson);
                            mapper.update(lesson, request);
                            lesson.setTranscriptStatus(TranscriptStatus.IDLE);
                            lesson.edited();
                        }));
    }

    @Override
    public LessonResponse draftTranscript(UUID actorId, UUID lessonId) {
        var lesson =
                change(
                        lessonId,
                        found -> {
                            requireNotPublished(found);
                            if (!gate.accepting()
                                    || !control.open(ControlApi.TRANSCRIPT_DRAFT, actorId))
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
    public LessonResponse publish(UUID lessonId, UUID revision) {
        return response(
                change(
                        lessonId,
                        lesson -> {
                            requireNotPublished(lesson);
                            if (!Objects.equals(revision, lesson.getReviewRevision()))
                                throw new ApiException(LessonError.LESSON_CHANGED, null);
                            publish(lesson);
                        }));
    }

    private static void publish(Lesson lesson) {
        requireNotPublished(lesson);
        if (lesson.getTranscript().isBlank())
            throw new ApiException(LessonError.LESSON_INCOMPLETE, null);
        lesson.setStatus(LessonStatus.PUBLISHED);
        lesson.setPublishedAt(Instant.now());
        lesson.setReviewRevision(null);
    }

    @Override
    public void submit(UUID lessonId) {
        change(
                lessonId,
                lesson -> {
                    if (lesson.getStatus() == LessonStatus.DRAFT
                            && lesson.getReviewRevision() == null)
                        lesson.setReviewRevision(UUID.randomUUID());
                });
    }

    @Override
    public void publishReviewed(UUID lessonId, UUID revision) {
        change(
                lessonId,
                lesson -> {
                    requireWaiting(lesson, revision);
                    publish(lesson);
                });
    }

    @Override
    public void giveBack(UUID lessonId, UUID revision) {
        change(
                lessonId,
                lesson -> {
                    requireWaiting(lesson, revision);
                    lesson.setReviewRevision(null);
                });
    }

    private static void requireWaiting(Lesson lesson, UUID revision) {
        if (revision == null || !revision.equals(lesson.getReviewRevision()))
            throw new ApiException(LessonError.LESSON_CHANGED, null);
    }

    @Override
    public LessonResponse archive(UUID lessonId) {
        return response(
                change(
                        lessonId,
                        lesson -> {
                            lesson.setStatus(LessonStatus.ARCHIVED);
                            lesson.setReviewRevision(null);
                        }));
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

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
