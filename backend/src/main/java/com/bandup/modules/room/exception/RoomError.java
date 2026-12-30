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
    MESSAGE_TOO_OLD(HttpStatus.CONFLICT, "Too late to edit this message"),
    TOO_MANY_PLANS(HttpStatus.CONFLICT, "Too many plans in one room"),
    PLAN_TIME_INVALID(HttpStatus.BAD_REQUEST, "The start has to be within the next year"),
    ATTEMPT_NOT_PLANNED(HttpStatus.CONFLICT, "Not an attempt at this plan's test and time"),
    CALL_FULL(HttpStatus.CONFLICT, "Too many people in this call"),
    CALL_SEAT_LOST(HttpStatus.CONFLICT, "This page is no longer in the call"),
    CALL_CAMERAS_FULL(HttpStatus.CONFLICT, "Too many cameras in this call"),
    CALL_SCREEN_TAKEN(HttpStatus.CONFLICT, "Somebody else shares their screen"),
    CALL_AUDIO_ONLY(HttpStatus.CONFLICT, "Calls carry no pictures for now"),
    CALL_MINUTES_USED(HttpStatus.CONFLICT, "No video minutes left today"),
    CALL_LOCKED(HttpStatus.FORBIDDEN, "This learner may not take part in calls"),
    ALLEY_LOCKED(
            HttpStatus.FORBIDDEN,
            "Several people reported this learner; an administrator looks at it"),
    CALL_PAUSED(HttpStatus.SERVICE_UNAVAILABLE, "No calls until next month"),
    CALL_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "The call could not be connected");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
