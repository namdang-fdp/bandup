package com.bandup.modules.content.review.enumType;

/** What happened to a test. Publishing is the approval, so there is no separate step for it. */
public enum ReviewAction {
    SUBMIT,
    REQUEST_CHANGES,
    PUBLISH,
    ARCHIVE,
    WITHDRAW
}
