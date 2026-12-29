package com.bandup.modules.practice.attempt.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum AttemptError implements ErrorCode {
    SPEAKING_NOT_AVAILABLE(HttpStatus.CONFLICT, "Speaking cannot be practised yet"),
    ATTEMPT_CLOSED(HttpStatus.CONFLICT, "The attempt was already submitted or abandoned"),
    ATTEMPT_EXPIRED(HttpStatus.CONFLICT, "Time is up; the saved answers can still be submitted"),
    EXAM_RUNNING(HttpStatus.CONFLICT, "Finish or abandon the running mock exam first"),
    ATTEMPT_NOT_SUBMITTED(HttpStatus.CONFLICT, "The attempt has no result yet"),
    MARKS_CHANGED(HttpStatus.CONFLICT, "These marks were changed somewhere else"),
    PLACEMENT_NOT_AVAILABLE(HttpStatus.CONFLICT, "There is no placement test for this skill now"),
    PLACEMENT_TAKEN(HttpStatus.CONFLICT, "You know the answers of this placement test already"),
    PLACEMENT_PAPER_UNFIT(
            HttpStatus.CONFLICT, "Choose a published VSTEP test of one part of this skill");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
