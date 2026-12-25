package com.bandup.modules.analytics.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum AnalyticsError implements ErrorCode {
    TOO_MANY_EVENTS(HttpStatus.CONFLICT, "This attempt has reported all it can"),
    ANALYSIS_NOT_READY(HttpStatus.CONFLICT, "This attempt has no guesses yet");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
