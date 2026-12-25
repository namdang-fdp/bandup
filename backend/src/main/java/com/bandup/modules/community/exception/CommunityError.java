package com.bandup.modules.community.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum CommunityError implements ErrorCode {
    PAGE_HIDDEN(HttpStatus.CONFLICT, "Turn on your public page first"),
    FRIENDS_FULL(HttpStatus.CONFLICT, "One of the two already has 200 friends");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
