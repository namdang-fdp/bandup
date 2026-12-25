package com.bandup.modules.practice.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

/** Shared by every way to practise. */
@RequiredArgsConstructor
public enum PracticeError implements ErrorCode {
    TEST_NOT_OPEN(HttpStatus.CONFLICT, "The test was withdrawn or replaced by a new version"),
    SPEECH_OFF(HttpStatus.SERVICE_UNAVAILABLE, "Scoring speech is turned off"),
    SPEECH_BUSY(HttpStatus.SERVICE_UNAVAILABLE, "Speech could not be scored right now");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
