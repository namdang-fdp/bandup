package com.bandup.modules.content.lesson.service;

import com.bandup.modules.content.catalog.dto.response.UploadResponse;
import com.bandup.modules.content.lesson.dto.request.CreateLessonRequest;
import com.bandup.modules.content.lesson.dto.request.CreateLessonUploadRequest;
import com.bandup.modules.content.lesson.dto.request.ListLessonsRequest;
import com.bandup.modules.content.lesson.dto.request.UpdateLessonRequest;
import com.bandup.modules.content.lesson.dto.response.LessonResponse;

import org.springframework.data.domain.Page;

import java.util.UUID;

/** Lessons as their editors see them. Callers have already checked the permission. */
public interface LessonService {
    Page<LessonResponse> list(ListLessonsRequest request);

    /**
     * @param bulk whether the actor may send large amounts
     */
    UploadResponse createUpload(UUID actorId, boolean bulk, CreateLessonUploadRequest request);

    LessonResponse create(UUID actorId, CreateLessonRequest request);

    LessonResponse get(UUID lessonId);

    LessonResponse update(UUID lessonId, UpdateLessonRequest request);

    LessonResponse draftTranscript(UUID actorId, UUID lessonId);

    LessonResponse publish(UUID lessonId, UUID revision);

    LessonResponse archive(UUID lessonId);

    /** The lesson of one item of a package. Does nothing when the item has one already. */
    void createFromIntake(UUID actorId, UUID itemId, CreateLessonRequest request);

    /** Asks for a review. Does nothing unless it is a draft that is not waiting yet. */
    void submit(UUID lessonId);

    /**
     * @param revision what the reviewer read; LESSON_CHANGED when it is no longer what waits
     */
    void publishReviewed(UUID lessonId, UUID revision);

    /** It stays a draft that editors can finish. */
    void giveBack(UUID lessonId, UUID revision);
}
