package com.bandup.modules.engagement.enumType;

public enum NotificationType {
    TEST_PUBLISHED,
    TEST_RETURNED,
    TEST_ARCHIVED,
    PLAN_ENDING,
    POST_PUBLISHED,
    POST_RETURNED,
    POST_REMOVED,
    /** Somebody commented below the learner's article. */
    POST_COMMENTED,
    /** Somebody answered the learner's comment, below an article or a test. */
    COMMENT_ANSWERED,
    ROOM_INVITATION,
    STUDY_REMINDER
}
