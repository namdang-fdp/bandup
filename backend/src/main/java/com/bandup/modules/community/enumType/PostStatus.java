package com.bandup.modules.community.enumType;

/** State of the author's copy. Whether an article is public is a row in post_publication. */
public enum PostStatus {
    DRAFT,
    IN_REVIEW,
    /** The same as what everyone reads. */
    PUBLISHED,
    /** Taken down by a reviewer. */
    REMOVED
}
