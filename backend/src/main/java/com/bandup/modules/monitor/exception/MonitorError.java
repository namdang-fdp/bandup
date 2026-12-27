package com.bandup.modules.monitor.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import lombok.experimental.Accessors;

import org.springframework.http.HttpStatus;

@Getter
@Accessors(fluent = true)
@RequiredArgsConstructor
public enum MonitorError implements ErrorCode {
    AI_COSTS_UNAVAILABLE("ai-service does not answer", HttpStatus.SERVICE_UNAVAILABLE);

    private final String message;
    private final HttpStatus status;
}
