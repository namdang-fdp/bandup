package com.bandup.modules.content.catalog.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum CatalogError implements ErrorCode {
    TEST_NOT_EDITABLE(HttpStatus.CONFLICT, "The test is in the wrong state for this change"),
    TEST_OUTDATED(HttpStatus.CONFLICT, "Another version already replaced the original test"),
    TEST_INVALID(HttpStatus.UNPROCESSABLE_CONTENT, "The test breaks the rules of its exam");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
