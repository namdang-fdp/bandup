package com.bandup.modules.room.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum RoomError implements ErrorCode {
    ROOM_FULL(HttpStatus.CONFLICT, "The room is full"),
    ROOM_BANNED(HttpStatus.FORBIDDEN, "The host does not let this learner back in"),
    ROOM_FRIENDS_ONLY(HttpStatus.FORBIDDEN, "Only friends of the host may enter"),
    TOO_MANY_ROOMS(HttpStatus.CONFLICT, "Too many open rooms"),
    TOO_MANY_MEMBERSHIPS(HttpStatus.CONFLICT, "Member of too many rooms"),
    TOO_FEW_SEATS(HttpStatus.CONFLICT, "More people are in the room than that"),
    NOT_HOST(HttpStatus.FORBIDDEN, "Only the host may do this"),
    NOT_A_FRIEND(HttpStatus.CONFLICT, "Only friends can be invited"),
    TIMER_MOVED(HttpStatus.CONFLICT, "The clock changed meanwhile"),
    TIMER_RUNNING(HttpStatus.CONFLICT, "Stop the clock before changing its mode"),
    TOO_MANY_TASKS(HttpStatus.CONFLICT, "Too many tasks on one day"),
    MESSAGE_TOO_OLD(HttpStatus.CONFLICT, "Too late to edit this message");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
