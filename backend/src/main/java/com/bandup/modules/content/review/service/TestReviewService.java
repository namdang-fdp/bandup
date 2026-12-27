package com.bandup.modules.content.review.service;

import com.bandup.modules.content.review.dto.response.TestReviewResponse;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Moves a test through its review and records each step with it. Callers check permissions:
 * content:write for the author's part, content:review for the rest, content:publish to publish and
 * archive.
 */
public interface TestReviewService {
    TestReviewResponse submit(UUID actorId, UUID testId);

    /** The author takes back a test nobody decided about yet. */
    TestReviewResponse withdraw(UUID actorId, UUID testId);

    /**
     * @param submissionId the SUBMIT step the reviewer read, as in {@link #publish}
     * @param packageId as in {@link #publish}
     */
    TestReviewResponse requestChanges(
            UUID actorId, UUID testId, UUID submissionId, String note, UUID packageId);

    /**
     * An author gets OWN_TEST unless {@code ownAllowed}, which only administrators have.
     *
     * @param submissionId the SUBMIT step the reviewer read; a newer one answers
     *     SUBMISSION_OUTDATED, so nobody approves text they have not seen
     * @param packageId when the reviewer decided about a whole package at once, else null
     */
    TestReviewResponse publish(
            UUID actorId, boolean ownAllowed, UUID testId, UUID submissionId, UUID packageId);

    /**
     * @param packageId as in {@link #publish}
     */
    TestReviewResponse archive(UUID actorId, UUID testId, String note, UUID packageId);

    /** The newest SUBMIT step of each test that has one. */
    Map<UUID, UUID> submissions(Collection<UUID> testIds);

    /** Oldest first; only the author's own tests. */
    List<TestReviewResponse> myHistory(UUID actorId, UUID testId);

    /** Oldest first; any test but a draft. */
    List<TestReviewResponse> history(UUID actorId, UUID testId);
}
