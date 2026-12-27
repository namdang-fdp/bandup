package com.bandup.modules.practice.mockexam.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum MockExamError implements ErrorCode {
    FEATURE_CLOSED(HttpStatus.FORBIDDEN, "Mock exams are not open to this learner"),
    TEST_NOT_FULL(HttpStatus.CONFLICT, "Only a test with every part can be a mock exam"),
    EXAM_ALREADY_RUNNING(HttpStatus.CONFLICT, "Another mock exam is running"),
    EXAM_ON_BREAK(HttpStatus.CONFLICT, "The next part has not started yet"),
    EXAM_TIME_UP(HttpStatus.CONFLICT, "Time is up; hand in the part with its last answers"),
    EXAM_PART_CLOSED(HttpStatus.CONFLICT, "This part is not open"),
    EXAM_CLOSED(HttpStatus.CONFLICT, "The exam was already handed in or abandoned"),
    EXAM_NOT_SUBMITTED(HttpStatus.CONFLICT, "The exam has no result yet"),
    AUDIO_PASSED(HttpStatus.CONFLICT, "A later recording has started already"),
    AUDIO_NOT_YET(HttpStatus.CONFLICT, "Start the recording before this one first");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
