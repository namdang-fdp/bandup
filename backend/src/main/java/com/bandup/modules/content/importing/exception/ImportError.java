package com.bandup.modules.content.importing.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum ImportError implements ErrorCode {
    IMPORT_FILES_TOO_LARGE(
            HttpStatus.UNPROCESSABLE_CONTENT, "The files of one import exceed 20 MB"),
    UPLOAD_MISSING(HttpStatus.CONFLICT, "A file was not uploaded, or by someone else"),
    IMPORT_NOT_FAILED(HttpStatus.CONFLICT, "Only a failed import can be repeated or removed");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
