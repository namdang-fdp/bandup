package com.bandup.modules.control.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum ControlError implements ErrorCode {
    LEVEL_NOT_POSSIBLE(HttpStatus.CONFLICT, "This one is either on or off for everybody"),
    CAPS_CROSSED(HttpStatus.CONFLICT, "Pictures cannot have a higher cap than calls");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
