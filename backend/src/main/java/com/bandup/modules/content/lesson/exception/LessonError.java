package com.bandup.modules.content.lesson.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum LessonError implements ErrorCode {
    LESSON_PUBLISHED(HttpStatus.CONFLICT, "Take the lesson down before changing it"),
    LESSON_INCOMPLETE(HttpStatus.CONFLICT, "A lesson needs a transcript before it is published"),
    LESSON_CHANGED(HttpStatus.CONFLICT, "This lesson changed or no longer waits; read it again"),
    UPLOAD_MISSING(HttpStatus.CONFLICT, "That upload is gone; upload the file again"),
    LESSON_DRAFTING(HttpStatus.CONFLICT, "The transcript is still being drafted"),
    DRAFTING_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "Drafting transcripts is turned off");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
