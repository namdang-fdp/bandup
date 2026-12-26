package com.bandup.modules.community.service;

import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.community.dto.request.AddCommentRequest;
import com.bandup.modules.community.dto.request.ListCommentsRequest;
import com.bandup.modules.community.dto.request.ListPageRequest;
import com.bandup.modules.community.dto.response.CommentResponse;
import com.bandup.modules.community.dto.response.CommentThreadResponse;

import org.springframework.data.domain.Page;

import java.util.UUID;

/**
 * Two learners, one of whom blocked the other, never see each other's comments. Below a test only
 * the parts the reader submitted exist, in any version of the test.
 */
public interface CommentService {
    /** NOT_FOUND unless the article is public. */
    CommentThreadResponse onPost(Principal actor, UUID postId, ListCommentsRequest request);

    /** COMMENTS_NEED_ATTEMPT when no part was submitted. */
    CommentThreadResponse onTest(Principal actor, UUID testId, ListCommentsRequest request);

    Page<CommentResponse> answers(Principal actor, UUID commentId, ListPageRequest request);

    CommentResponse addToPost(Principal actor, UUID postId, AddCommentRequest request);

    CommentResponse addToTest(Principal actor, UUID testId, AddCommentRequest request);

    CommentResponse edit(Principal actor, UUID commentId, String text);

    /** Keeps an empty place while there are answers. */
    void delete(UUID actorId, UUID commentId);

    /** For reviewers. Hiding settles the open reports about it. */
    void setHidden(Principal actor, UUID commentId, boolean hidden);

    /** NOT_FOUND unless this reader can see the comment; answers who wrote it. */
    UUID authorOf(Principal actor, UUID commentId);
}
