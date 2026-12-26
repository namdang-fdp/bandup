package com.bandup.modules.community.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.community.dto.request.ListPageRequest;
import com.bandup.modules.community.dto.response.PersonResponse;
import com.bandup.modules.community.dto.response.PostForMeResponse;
import com.bandup.modules.community.dto.response.PostReactionsResponse;
import com.bandup.modules.community.dto.response.PostStatsResponse;
import com.bandup.modules.community.dto.response.PostSummaryResponse;
import com.bandup.modules.community.entity.PostDayView;
import com.bandup.modules.community.entity.PostReaction;
import com.bandup.modules.community.entity.SavedPost;
import com.bandup.modules.community.enumType.ReactionType;
import com.bandup.modules.community.repository.BlockRepository;
import com.bandup.modules.community.repository.PostPublicationRepository;
import com.bandup.modules.community.repository.PostReactionRepository;
import com.bandup.modules.community.repository.PostRepository;
import com.bandup.modules.community.repository.PostViewRepository;
import com.bandup.modules.community.repository.SavedPostRepository;
import com.bandup.modules.community.service.BlogService;
import com.bandup.modules.community.service.PostFeedbackService;
import com.bandup.modules.identity.api.IdentityApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PostFeedbackServiceImpl implements PostFeedbackService {
    private static final RateLimit LIMIT = new RateLimit("post-feedback", 60, 1_000);
    private static final int DAYS = 30;

    PostRepository posts;
    PostPublicationRepository publications;
    PostReactionRepository reactions;
    SavedPostRepository saved;
    PostViewRepository views;
    BlockRepository blocks;
    BlogService blog;
    IdentityApi identity;
    RateLimiter limiter;

    @Override
    @Transactional(readOnly = true)
    public PostForMeResponse forMe(UUID actorId, UUID postId) {
        requirePublic(postId);
        UUID authorId = posts.findById(postId).orElseThrow().getAuthorId();
        var card = identity.learnerCards(List.of(authorId)).get(authorId);
        // Whoever was blocked is not led to the page that would answer them 404.
        boolean shown =
                card != null
                        && card.visible()
                        && !blocks.existsByBlockerIdAndBlockedId(authorId, actorId);
        return new PostForMeResponse(
                reactions
                        .findByPostIdAndUserId(postId, actorId)
                        .map(PostReaction::getType)
                        .orElse(null),
                saved.existsById(new SavedPost.Key(actorId, postId)),
                authorId.equals(actorId),
                new PersonResponse(
                        authorId,
                        card == null ? "" : card.displayName(),
                        shown ? card.handle() : null,
                        shown ? card.avatarUrl() : null));
    }

    @Override
    @Transactional
    public void react(UUID actorId, UUID postId, ReactionType type) {
        requirePublic(postId);
        limiter.check(LIMIT, actorId);
        reactions.set(postId, actorId, type, Instant.now());
    }

    @Override
    @Transactional
    public void removeReaction(UUID actorId, UUID postId) {
        reactions.remove(postId, actorId);
    }

    @Override
    @Transactional
    public void save(UUID actorId, UUID postId) {
        requirePublic(postId);
        limiter.check(LIMIT, actorId);
        saved.insertIfAbsent(actorId, postId, Instant.now());
    }

    @Override
    @Transactional
    public void removeSaved(UUID actorId, UUID postId) {
        saved.remove(actorId, postId);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<PostSummaryResponse> listSaved(UUID actorId, ListPageRequest request) {
        var page = saved.findPublic(actorId, PageRequest.of(request.page(), request.size()));
        var summaries =
                blog.summaries(page.getContent()).stream()
                        .collect(Collectors.toMap(PostSummaryResponse::id, Function.identity()));
        return page.map(summaries::get);
    }

    @Override
    @Transactional(readOnly = true)
    public PostStatsResponse stats(UUID actorId, UUID postId) {
        var post =
                posts.findById(postId)
                        .filter(p -> p.getAuthorId().equals(actorId))
                        .orElseThrow(PostFeedbackServiceImpl::notFound);
        var from = PostViewServiceImpl.day(Instant.now()).minusDays(DAYS - 1);
        var byDay =
                views.findDays(postId, from).stream()
                        .collect(Collectors.toMap(PostDayView::getDay, PostDayView::getViews));
        return new PostStatsResponse(
                post.getViewCount(),
                blog.reactions(List.of(postId))
                        .getOrDefault(postId, new PostReactionsResponse(0, 0, 0)),
                saved.countByPostId(postId),
                blog.commentCounts(List.of(postId)).getOrDefault(postId, 0L),
                from.datesUntil(from.plusDays(DAYS))
                        .map(day -> new PostStatsResponse.Day(day, byDay.getOrDefault(day, 0)))
                        .toList());
    }

    private void requirePublic(UUID postId) {
        if (!publications.existsById(postId)) throw notFound();
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
