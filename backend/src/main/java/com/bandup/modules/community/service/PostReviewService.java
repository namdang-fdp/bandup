package com.bandup.modules.community.service;

import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.community.dto.response.PostDraftResponse;

import java.util.UUID;

/**
 * Decides what is public. Callers need blog:review; about their own articles only administrators
 * decide, others get OWN_POST.
 */
public interface PostReviewService {
    /** POST_OUTDATED unless {@code submissionId} is the last submission. */
    PostDraftResponse publish(Principal actor, UUID postId, UUID submissionId);

    void sendBack(Principal actor, UUID postId, String note);

    /** Nobody but the author and reviewers can read it from now on. */
    PostDraftResponse remove(Principal actor, UUID postId, String note);

    PostDraftResponse setFeatured(UUID postId, boolean on);

    PostDraftResponse setCommentsLocked(UUID postId, boolean on);
}
