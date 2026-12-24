package com.bandup.modules.practice.scoring.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum GradingError implements ErrorCode {
    WRITING_EMPTY(HttpStatus.CONFLICT, "There is no text to grade"),
    GRADING_NOT_SUPPORTED(HttpStatus.CONFLICT, "AI cannot grade this kind of question"),
    GRADING_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "AI grading is turned off");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
