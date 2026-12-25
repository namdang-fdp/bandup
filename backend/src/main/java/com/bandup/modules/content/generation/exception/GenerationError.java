package com.bandup.modules.content.generation.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum GenerationError implements ErrorCode {
    GENERATIONS_USED_UP(HttpStatus.CONFLICT, "Ten generations a day; try again tomorrow"),
    GENERATION_NOT_FAILED(
            HttpStatus.CONFLICT, "Only a failed generation can be repeated or removed");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
