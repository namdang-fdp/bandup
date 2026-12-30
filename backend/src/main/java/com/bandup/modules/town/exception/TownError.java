package com.bandup.modules.town.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum TownError implements ErrorCode {
    TOM_OFF(HttpStatus.SERVICE_UNAVAILABLE, "Talking with Tom is turned off"),
    TOM_AI_OFF(HttpStatus.SERVICE_UNAVAILABLE, "AI takes no new work at the moment"),
    TOM_VISIT_USED(HttpStatus.CONFLICT, "The visit of today is used up"),
    TOM_DAY_SPENT(HttpStatus.CONFLICT, "Tom has talked enough today; try again tomorrow"),
    TOM_BUSY(HttpStatus.SERVICE_UNAVAILABLE, "Tom could not answer right now");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
