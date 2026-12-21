package com.bandup.common.exception;

public final class ApiException extends RuntimeException {
    private final ErrorCode code;
    private final Object details;

    /** Only supply public, client-safe details. */
    public ApiException(ErrorCode code, Object details) {
        super(code.message());
        this.code = code;
        this.details = details;
    }

    ErrorCode code() {
        return code;
    }

    Object details() {
        return details;
    }
}
