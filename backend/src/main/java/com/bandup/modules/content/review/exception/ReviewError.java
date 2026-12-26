package com.bandup.modules.content.review.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum ReviewError implements ErrorCode {
    SUBMISSION_OUTDATED(HttpStatus.CONFLICT, "The author submitted a newer version; read it first"),
    OWN_FLAG(HttpStatus.CONFLICT, "Someone else must handle reports about your test"),
    FLAG_CLOSED(HttpStatus.CONFLICT, "Somebody already handled this report");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
