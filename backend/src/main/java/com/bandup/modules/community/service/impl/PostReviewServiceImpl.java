package com.bandup.modules.community.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.community.dto.response.PostDraftResponse;
import com.bandup.modules.community.entity.Post;
import com.bandup.modules.community.entity.PostReview;
import com.bandup.modules.community.enumType.PostReviewAction;
import com.bandup.modules.community.enumType.PostStatus;
import com.bandup.modules.community.event.PostPublishedEvent;
import com.bandup.modules.community.event.PostRemovedEvent;
import com.bandup.modules.community.event.PostReturnedEvent;
import com.bandup.modules.community.exception.CommunityError;
import com.bandup.modules.community.repository.PostPublicationRepository;
import com.bandup.modules.community.repository.PostRepository;
import com.bandup.modules.community.repository.PostReviewRepository;
import com.bandup.modules.community.repository.ReportRepository;
import com.bandup.modules.community.service.PostPublishingService;
import com.bandup.modules.community.service.PostReviewService;
import com.bandup.modules.community.service.PostService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PostReviewServiceImpl implements PostReviewService {
    private static final int MAX_FEATURED = 3;

    PostRepository posts;
    PostPublicationRepository publications;
    PostReviewRepository reviews;
    ReportRepository reports;
    PostPublishingService publishing;
    PostService drafts;
    ApplicationEventPublisher events;

    @Override
    @Transactional
    public PostDraftResponse publish(
            UUID actorId, boolean ownAllowed, UUID postId, UUID submissionId, UUID packageId) {
        var post = waiting(actorId, ownAllowed, postId);
        requireLast(postId, submissionId);
        publishing.publish(post);
        var step = record(post, PostReviewAction.PUBLISH, actorId, null);
        events.publishEvent(
                new PostPublishedEvent(
                        step.getId(),
                        postId,
                        post.getAuthorId(),
                        post.getTitle(),
                        post.getSlug(),
                        post.getAuthorId().equals(actorId),
                        step.getCreatedAt(),
                        packageId));
        return drafts.getSubmitted(postId);
    }

    @Override
    @Transactional
    public void sendBack(
            UUID actorId,
            boolean ownAllowed,
            UUID postId,
            UUID submissionId,
            String note,
            UUID packageId) {
        var post = waiting(actorId, ownAllowed, postId);
        if (submissionId != null) requireLast(postId, submissionId);
        post.setStatus(PostStatus.DRAFT);
        post.changed();
        var step = record(post, PostReviewAction.RETURN, actorId, note);
        events.publishEvent(
                new PostReturnedEvent(
                        step.getId(),
                        postId,
                        post.getAuthorId(),
                        post.getTitle(),
                        note,
                        post.getAuthorId().equals(actorId),
                        step.getCreatedAt(),
                        packageId));
    }

    @Override
    @Transactional
    public PostDraftResponse remove(
            UUID actorId, boolean ownAllowed, UUID postId, String note, UUID packageId) {
        var post = lock(postId);
        requireMayDecide(actorId, ownAllowed, post);
        // The title readers knew: the author may be working on another one.
        String title =
                publications
                        .findById(postId)
                        .orElseThrow(PostReviewServiceImpl::notPublic)
                        .getTitle();
        publishing.retract(post);
        post.setStatus(PostStatus.REMOVED);
        // An editor that is still open must not save over this without noticing.
        post.changed();
        reports.resolveAbout(postId, actorId, Instant.now());
        var step = record(post, PostReviewAction.REMOVE, actorId, note);
        events.publishEvent(
                new PostRemovedEvent(
                        step.getId(),
                        postId,
                        post.getAuthorId(),
                        title,
                        note,
                        post.getAuthorId().equals(actorId),
                        step.getCreatedAt(),
                        packageId));
        return drafts.getSubmitted(postId);
    }

    @Override
    @Transactional
    public PostDraftResponse setFeatured(UUID postId, boolean on) {
        var post = lock(postId);
        requirePublic(postId);
        if (on && post.getFeaturedAt() == null) {
            if (posts.countByFeaturedAtNotNull() >= MAX_FEATURED)
                throw new ApiException(CommunityError.TOO_MANY_FEATURED, null);
            post.setFeaturedAt(Instant.now());
        }
        if (!on) post.setFeaturedAt(null);
        posts.flush();
        return drafts.getSubmitted(postId);
    }

    @Override
    @Transactional
    public PostDraftResponse setCommentsLocked(UUID postId, boolean on) {
        var post = lock(postId);
        requirePublic(postId);
        post.setCommentsLocked(on);
        posts.flush();
        return drafts.getSubmitted(postId);
    }

    private Post waiting(UUID actorId, boolean ownAllowed, UUID postId) {
        var post = lock(postId);
        if (post.getStatus() != PostStatus.IN_REVIEW)
            throw new ApiException(CommunityError.POST_NOT_EDITABLE, null);
        requireMayDecide(actorId, ownAllowed, post);
        return post;
    }

    private void requireLast(UUID postId, UUID submissionId) {
        reviews.findFirstByPostIdAndActionOrderByIdDesc(postId, PostReviewAction.SUBMIT)
                .filter(last -> last.getId().equals(submissionId))
                .orElseThrow(() -> new ApiException(CommunityError.POST_OUTDATED, null));
    }

    private static void requireMayDecide(UUID actorId, boolean ownAllowed, Post post) {
        if (!ownAllowed && post.getAuthorId().equals(actorId))
            throw new ApiException(CommunityError.OWN_POST, null);
    }

    private void requirePublic(UUID postId) {
        if (!publications.existsById(postId)) throw notPublic();
    }

    private static ApiException notPublic() {
        return new ApiException(CommunityError.POST_NOT_EDITABLE, null);
    }

    private PostReview record(Post post, PostReviewAction action, UUID actorId, String note) {
        return reviews.saveAndFlush(new PostReview(post.getId(), action, actorId, note));
    }

    private Post lock(UUID postId) {
        return posts.findLockedById(postId)
                // Reviewers learn nothing about what was never submitted.
                .filter(post ->
                        post.getStatus() != PostStatus.DRAFT || publications.existsById(postId))
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }
}
