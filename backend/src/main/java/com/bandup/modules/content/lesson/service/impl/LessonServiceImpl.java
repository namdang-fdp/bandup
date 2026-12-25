package com.bandup.modules.content.lesson.service.impl;

import com.bandup.modules.content.catalog.dto.response.UploadResponse;
import com.bandup.modules.content.lesson.dto.request.CreateLessonRequest;
import com.bandup.modules.content.lesson.dto.request.CreateLessonUploadRequest;
import com.bandup.modules.content.lesson.dto.request.ListLessonsRequest;
import com.bandup.modules.content.lesson.dto.request.UpdateLessonRequest;
import com.bandup.modules.content.lesson.dto.response.LessonResponse;
import com.bandup.modules.content.lesson.service.LessonService;

import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;

import java.util.UUID;

/** Only the contract so far: BAND-87 fills this in. */
@Service
public class LessonServiceImpl implements LessonService {
    @Override
    public Page<LessonResponse> list(ListLessonsRequest request) {
        throw new UnsupportedOperationException();
    }

    @Override
    public UploadResponse createUpload(UUID actorId, CreateLessonUploadRequest request) {
        throw new UnsupportedOperationException();
    }

    @Override
    public LessonResponse create(UUID actorId, CreateLessonRequest request) {
        throw new UnsupportedOperationException();
    }

    @Override
    public LessonResponse get(UUID lessonId) {
        throw new UnsupportedOperationException();
    }

    @Override
    public LessonResponse update(UUID lessonId, UpdateLessonRequest request) {
        throw new UnsupportedOperationException();
    }

    @Override
    public LessonResponse draftTranscript(UUID actorId, UUID lessonId) {
        throw new UnsupportedOperationException();
    }

    @Override
    public LessonResponse publish(UUID lessonId) {
        throw new UnsupportedOperationException();
    }

    @Override
    public LessonResponse archive(UUID lessonId) {
        throw new UnsupportedOperationException();
    }
}
