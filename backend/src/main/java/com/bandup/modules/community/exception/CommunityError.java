package com.bandup.modules.community.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum CommunityError implements ErrorCode {
    PAGE_HIDDEN(HttpStatus.CONFLICT, "Turn on your public page first"),
    FRIENDS_FULL(HttpStatus.CONFLICT, "One of the two already has 200 friends"),
    CONTENT_REFUSED(HttpStatus.BAD_REQUEST, "The text holds something that is not allowed"),
    PICTURE_REFUSED(HttpStatus.BAD_REQUEST, "The file is not a usable JPEG picture"),
    UPLOAD_MISSING(HttpStatus.CONFLICT, "A picture was not uploaded, or by someone else"),
    POST_CHANGED(HttpStatus.CONFLICT, "The article changed since it was read"),
    POST_NOT_EDITABLE(HttpStatus.CONFLICT, "Not possible in the current state of the article"),
    POST_INCOMPLETE(HttpStatus.CONFLICT, "The article is not ready to be submitted"),
    POST_OUTDATED(HttpStatus.CONFLICT, "The author submitted a newer version"),
    OWN_POST(HttpStatus.CONFLICT, "Someone else must decide about your own content"),
    TOO_MANY_POSTS(HttpStatus.CONFLICT, "Too many unpublished articles"),
    TOO_MANY_IN_REVIEW(HttpStatus.CONFLICT, "Too many articles are waiting for review"),
    TOO_MANY_PICTURES(HttpStatus.CONFLICT, "The article has too many pictures"),
    TOO_MANY_FEATURED(HttpStatus.CONFLICT, "Three articles are featured already"),
    TAG_EXISTS(HttpStatus.CONFLICT, "There is a tag with this name"),
    COMMENTS_CLOSED(HttpStatus.CONFLICT, "Nobody can comment here now"),
    COMMENTS_NEED_ATTEMPT(HttpStatus.FORBIDDEN, "Submit this part of the test first"),
    TOO_MANY_LINKS(HttpStatus.BAD_REQUEST, "A comment may hold two links at most"),
    REPORT_CLOSED(HttpStatus.CONFLICT, "Somebody closed this report already");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
