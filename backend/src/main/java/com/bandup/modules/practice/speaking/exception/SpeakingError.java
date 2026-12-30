package com.bandup.modules.practice.speaking.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum SpeakingError implements ErrorCode {
    SPEAKING_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "The speaking room is closed"),
    NO_SPEAKING_PART(HttpStatus.CONFLICT, "The test has no such speaking part"),
    TRIAL_ONE_PART(HttpStatus.CONFLICT, "The free trial covers one part"),
    SPEAKING_RUNNING(HttpStatus.CONFLICT, "Another speaking session is still running"),
    NOT_YOUR_TURN(HttpStatus.CONFLICT, "Wait in the queue until you are called"),
    SESSION_OVER(HttpStatus.CONFLICT, "The speaking session is over"),
    NOTHING_TO_GRADE(HttpStatus.CONFLICT, "The session has no grading that failed"),
    NOT_GRADED(HttpStatus.CONFLICT, "The session is not graded yet"),
    NO_TRIES_LEFT(HttpStatus.CONFLICT, "This question was said again often enough"),
    TICKET_INVALID(HttpStatus.FORBIDDEN, "The ticket is unknown, used or too old"),
    WRONG_SIDE(HttpStatus.CONFLICT, "The room is on the other side; ask for a new ticket"),
    EXAMINER_NOT_READY(HttpStatus.CONFLICT, "The examiner is not ready"),
    EXAMINER_LIMIT(HttpStatus.CONFLICT, "No more examiners; delete one first"),
    EXAMINER_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "New examiners cannot be made now");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
