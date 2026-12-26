package com.bandup.modules.community.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.community.dto.request.ListPostsRequest;
import com.bandup.modules.community.dto.response.PostAddressResponse;
import com.bandup.modules.community.dto.response.PostPictureResponse;
import com.bandup.modules.community.dto.response.PostReactionsResponse;
import com.bandup.modules.community.dto.response.PostResponse;
import com.bandup.modules.community.dto.response.PostSummaryResponse;
import com.bandup.modules.community.dto.response.TagResponse;
import com.bandup.modules.community.entity.PostTag;
import com.bandup.modules.community.entity.PublishedPost;
import com.bandup.modules.community.entity.ReactionTally;
import com.bandup.modules.community.entity.Tag;
import com.bandup.modules.community.entity.Tally;
import com.bandup.modules.community.enumType.ReactionType;
import com.bandup.modules.community.mapper.PostMapper;
import com.bandup.modules.community.policy.SearchTextPolicy;
import com.bandup.modules.community.repository.CommentRepository;
import com.bandup.modules.community.repository.PostPublicationRepository;
import com.bandup.modules.community.repository.PostReactionRepository;
import com.bandup.modules.community.repository.PostRepository;
import com.bandup.modules.community.repository.PostSlugRepository;
import com.bandup.modules.community.repository.TagRepository;
import com.bandup.modules.community.service.BlogService;
import com.bandup.modules.community.service.PostPictureService;
import com.bandup.modules.identity.api.IdentityApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class BlogServiceImpl implements BlogService {
    private static final PostReactionsResponse NO_REACTIONS = new PostReactionsResponse(0, 0, 0);
    private static final int RELATED = 3;
    private static final int MAX_ADDRESSES = 5_000;

    PostPublicationRepository publications;
    PostRepository posts;
    PostSlugRepository slugs;
    TagRepository tags;
    PostReactionRepository reactions;
    CommentRepository comments;
    PostPictureService pictures;
    IdentityApi identity;
    PostMapper mapper;

    @Override
    @Transactional(readOnly = true)
    public Page<PostSummaryResponse> list(ListPostsRequest request) {
        var words = SearchTextPolicy.words(request.q());
        var pageable = PageRequest.of(request.page(), request.size());
        // Something was typed, but no letter or digit.
        if (words.equals(SearchTextPolicy.NO_WORDS) && !request.q().isBlank())
            return Page.empty(pageable);
        var found =
                publications.findPublished(
                        request.tag(), request.authorId(), request.featured(), words, pageable);
        return new PageImpl<>(describe(found.getContent()), pageable, found.getTotalElements());
    }

    @Override
    @Transactional(readOnly = true)
    public PostResponse get(String slug) {
        var live =
                slugs.findById(slug.toLowerCase(Locale.ROOT))
                        .flatMap(address -> publications.findById(address.getPostId()))
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        UUID postId = live.getPostId();
        return new PostResponse(
                summaries(List.of(postId)).getFirst(),
                mapper.toResponse(live.getContent()),
                pictures.listPublic(live.getImageIds()),
                posts.findById(postId).orElseThrow().getViewCount(),
                reactions(List.of(postId)).getOrDefault(postId, NO_REACTIONS),
                summaries(publications.findRelated(postId, Limit.of(RELATED))));
    }

    @Override
    @Transactional(readOnly = true)
    public List<PostSummaryResponse> summaries(List<UUID> postIds) {
        var found =
                describe(publications.findPublished(postIds)).stream()
                        .collect(Collectors.toMap(PostSummaryResponse::id, Function.identity()));
        return postIds.stream().map(found::get).filter(Objects::nonNull).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<TagResponse> tags() {
        return tags.findUses().stream().map(mapper::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<PostAddressResponse> addresses() {
        return publications
                .findPublished(
                        null,
                        null,
                        null,
                        SearchTextPolicy.NO_WORDS,
                        PageRequest.of(0, MAX_ADDRESSES))
                .map(mapper::toAddress)
                .getContent();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, PostReactionsResponse> reactions(Collection<UUID> postIds) {
        return reactions.count(postIds).stream()
                .collect(
                        Collectors.groupingBy(
                                ReactionTally::postId,
                                Collectors.collectingAndThen(
                                        Collectors.toMap(ReactionTally::type, ReactionTally::count),
                                        BlogServiceImpl::reactions)));
    }

    private static PostReactionsResponse reactions(Map<ReactionType, Long> counts) {
        return new PostReactionsResponse(
                counts.getOrDefault(ReactionType.LIKE, 0L),
                counts.getOrDefault(ReactionType.LOVE, 0L),
                counts.getOrDefault(ReactionType.INSIGHTFUL, 0L));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Long> commentCounts(Collection<UUID> postIds) {
        return comments.count(postIds).stream().collect(Collectors.toMap(Tally::id, Tally::count));
    }

    private List<PostSummaryResponse> describe(List<PublishedPost> found) {
        var names =
                identity.displayNames(
                        found.stream().map(PublishedPost::authorId).collect(Collectors.toSet()));
        var covers =
                pictures
                        .listPublic(
                                found.stream()
                                        .map(PublishedPost::coverImageId)
                                        .filter(Objects::nonNull)
                                        .toList())
                        .stream()
                        .collect(Collectors.toMap(PostPictureResponse::id, Function.identity()));
        var ids = found.stream().map(PublishedPost::postId).toList();
        var tagsOf = tagsOf(ids);
        var reactionsOf = reactions(ids);
        var commentsOf = commentCounts(ids);
        return found.stream()
                .map(post ->
                        mapper.toSummary(
                                post,
                                post.coverImageId() == null
                                        ? null
                                        : covers.get(post.coverImageId()),
                                names.getOrDefault(post.authorId(), ""),
                                tagsOf.getOrDefault(post.postId(), List.of()),
                                reactionsOf.getOrDefault(post.postId(), NO_REACTIONS).total(),
                                commentsOf.getOrDefault(post.postId(), 0L)))
                .toList();
    }

    private Map<UUID, List<PostSummaryResponse.Tag>> tagsOf(List<UUID> postIds) {
        var links = tags.findByPosts(postIds);
        var byId =
                tags
                        .findAllById(
                                links.stream().map(PostTag::getTagId).collect(Collectors.toSet()))
                        .stream()
                        .collect(Collectors.toMap(Tag::getId, mapper::toResponse));
        return links.stream()
                .collect(
                        Collectors.groupingBy(
                                PostTag::getPostId,
                                Collectors.mapping(
                                        link -> byId.get(link.getTagId()), Collectors.toList())));
    }
}
