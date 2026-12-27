package com.bandup.modules.vocabulary.enumType;

public enum IdeaQuestionStatus {
    /** Came in a package, and was not sent for a review or was given back. */
    DRAFT,
    IN_REVIEW,
    /** The only ones learners see and answer. */
    PUBLISHED,
    /** Answers from before can still be read. */
    ARCHIVED
}
