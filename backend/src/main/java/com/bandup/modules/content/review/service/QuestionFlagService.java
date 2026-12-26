package com.bandup.modules.content.review.service;

import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.content.api.dto.FlagReceipt;
import com.bandup.modules.content.review.dto.request.ListFlagsRequest;
import com.bandup.modules.content.review.dto.response.FlagResponse;
import com.bandup.modules.content.review.dto.response.MyTestFlagResponse;
import com.bandup.modules.content.review.enumType.FlagReason;

import org.springframework.data.domain.Page;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** What learners reported about published tests, until a reviewer closes it. */
public interface QuestionFlagService {
    /**
     * Gives the open report back when the learner already has the same one. The caller checks that
     * the question belongs to the test.
     */
    FlagReceipt report(
            UUID reporterId, UUID testId, UUID questionId, FlagReason reason, String note);

    /** Open ones, for reviewers. */
    Page<FlagResponse> list(Principal actor, ListFlagsRequest request);

    /** Open ones of a test the caller wrote. */
    List<MyTestFlagResponse> listMine(UUID actorId, UUID testId);

    /** Reviewers close reports about the tests of others; administrators close every one. */
    void resolve(Principal actor, UUID flagId);

    /** The same when there is nothing to fix. */
    void dismiss(Principal actor, UUID flagId);

    /** Reports closed more than 90 days ago keep what was reported, not by whom. */
    void forgetReporters(Instant now);
}
