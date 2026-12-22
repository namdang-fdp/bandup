package com.bandup.modules.identity.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum IdentityError implements ErrorCode {
    INVALID_PROFILE(HttpStatus.BAD_REQUEST, "Invalid profile value"),
    OWN_ROLE_CHANGE(HttpStatus.CONFLICT, "Administrators cannot change their own roles");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
