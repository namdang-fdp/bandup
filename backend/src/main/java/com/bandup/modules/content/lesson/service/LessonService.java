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

    UploadResponse createUpload(UUID actorId, CreateLessonUploadRequest request);

    LessonResponse create(UUID actorId, CreateLessonRequest request);

    LessonResponse get(UUID lessonId);

    LessonResponse update(UUID lessonId, UpdateLessonRequest request);

    LessonResponse draftTranscript(UUID actorId, UUID lessonId);

    LessonResponse publish(UUID lessonId);

    LessonResponse archive(UUID lessonId);
}
