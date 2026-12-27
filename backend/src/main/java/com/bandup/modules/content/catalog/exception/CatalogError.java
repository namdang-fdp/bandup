package com.bandup.modules.content.catalog.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum CatalogError implements ErrorCode {
    TEST_NOT_EDITABLE(HttpStatus.CONFLICT, "The test is in the wrong state for this change"),
    TEST_WITHDRAWN(HttpStatus.CONFLICT, "The author took the test back"),
    TEST_CHANGED(HttpStatus.CONFLICT, "The test was saved from somewhere else in the meantime"),
    TEST_OUTDATED(HttpStatus.CONFLICT, "The original test was already replaced or archived"),
    TOO_MANY_DRAFTS(HttpStatus.CONFLICT, "One author keeps up to 100 unpublished tests"),
    TEST_UNDER_EXAM(HttpStatus.CONFLICT, "You are taking this test as a mock exam"),
    OWN_TEST(HttpStatus.CONFLICT, "Someone else must publish your test"),
    TEST_TOO_LARGE(HttpStatus.UNPROCESSABLE_CONTENT, "The files of one test exceed 200 MB"),
    DRAFTS_TOO_LARGE(
            HttpStatus.UNPROCESSABLE_CONTENT,
            "The files of one author's unpublished tests exceed 2 GB"),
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
