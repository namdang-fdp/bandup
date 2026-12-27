package com.bandup.modules.community.service;

import com.bandup.modules.community.dto.response.PostDraftResponse;

import java.util.UUID;

/**
 * Decides what is public. Callers need blog:review; about their own articles only administrators
 * decide ({@code ownAllowed}), others get OWN_POST. {@code packageId} is null for a single article.
 */
public interface PostReviewService {
    /** POST_OUTDATED unless {@code submissionId} is the last submission. */
    PostDraftResponse publish(
            UUID actorId, boolean ownAllowed, UUID postId, UUID submissionId, UUID packageId);

    /**
     * @param submissionId as above, or null to give back whatever waits
     */
    void sendBack(
            UUID actorId,
            boolean ownAllowed,
            UUID postId,
            UUID submissionId,
            String note,
            UUID packageId);

    /** Nobody but the author and reviewers can read it from now on. */
    PostDraftResponse remove(
            UUID actorId, boolean ownAllowed, UUID postId, String note, UUID packageId);

    PostDraftResponse setFeatured(UUID postId, boolean on);

    PostDraftResponse setCommentsLocked(UUID postId, boolean on);
}
