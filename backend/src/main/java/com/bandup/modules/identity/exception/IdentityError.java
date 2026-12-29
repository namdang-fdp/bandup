package com.bandup.modules.identity.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum IdentityError implements ErrorCode {
    INVALID_PROFILE(HttpStatus.BAD_REQUEST, "Invalid profile value"),
    // One answer for both, so it does not tell whether a hidden account has the name.
    HANDLE_TAKEN(HttpStatus.CONFLICT, "This address is taken or reserved"),
    HANDLE_LOCKED(HttpStatus.CONFLICT, "The address changed less than 30 days ago"),
    OWN_ROLE_CHANGE(HttpStatus.CONFLICT, "Administrators cannot change their own roles"),
    // Not 401: the web app would take that for the end of the administrator's session.
    INVALID_CODE(HttpStatus.FORBIDDEN, "Wrong or used verification code"),
    TOO_MANY_TOKENS(HttpStatus.CONFLICT, "Revoke a token before creating another one"),
    OWN_ACCOUNT(HttpStatus.CONFLICT, "Administrators cannot do this to themselves"),
    TARGET_IS_ADMIN(HttpStatus.CONFLICT, "Revoke the ADMIN role first"),
    EMAIL_MISMATCH(HttpStatus.CONFLICT, "The email is not this user's"),
    NO_TWO_FACTOR(HttpStatus.CONFLICT, "This user has no two-factor to reset"),
    ERASURE_PENDING(HttpStatus.CONFLICT, "This account is about to be deleted"),
    ERASURE_STARTED(HttpStatus.CONFLICT, "The deletion has started"),
    ERASURE_NOT_FAILED(HttpStatus.CONFLICT, "Only a deletion that stopped can be run again");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
