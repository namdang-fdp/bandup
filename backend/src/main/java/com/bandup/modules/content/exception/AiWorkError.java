package com.bandup.modules.content.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum AiWorkError implements ErrorCode {
    AI_WORK_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "AI takes no new work at the moment"),
    AI_BUDGET_SPENT(HttpStatus.CONFLICT, "The AI budget of today is spent; try again tomorrow"),
    AI_WORK_RUNNING(HttpStatus.CONFLICT, "One import or generation at a time");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
