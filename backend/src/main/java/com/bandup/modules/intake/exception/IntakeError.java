package com.bandup.modules.intake.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum IntakeError implements ErrorCode {
    UNKNOWN_TYPE(HttpStatus.NOT_FOUND, "No such type of content"),
    BULK_TOKEN_REQUIRED(
            HttpStatus.FORBIDDEN, "Only a bulk token of an administrator may send this"),
    TOO_MANY_ITEMS(HttpStatus.BAD_REQUEST, "Too many items in one package"),
    DUPLICATE_REF(HttpStatus.BAD_REQUEST, "Two items have the same ref"),
    SOURCE_REQUIRED(HttpStatus.BAD_REQUEST, "A package for everybody must name its source"),
    SENDER_REF_USED(HttpStatus.CONFLICT, "This senderRef belongs to a package with other content"),
    PACKAGE_BUSY(HttpStatus.CONFLICT, "Something else is running on this package"),
    SAMPLES_UNREAD(HttpStatus.CONFLICT, "Read your samples first"),
    OWN_PACKAGE(HttpStatus.CONFLICT, "Somebody else must publish what you sent"),
    ITEM_CHANGED(HttpStatus.CONFLICT, "This item was sent again or is no longer in review"),
    TYPE_NOT_EDITABLE(HttpStatus.CONFLICT, "Content of this type is changed on the web only"),
    WRONG_TYPE(HttpStatus.CONFLICT, "This item is content of another type"),
    ITEM_NOT_EDITABLE(HttpStatus.CONFLICT, "In this state the item is changed on the web only"),
    ITEM_OUTDATED(HttpStatus.CONFLICT, "The content was changed since; read the item again"),
    ITEM_REFUSED(HttpStatus.UNPROCESSABLE_CONTENT, "The new content is not accepted");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
