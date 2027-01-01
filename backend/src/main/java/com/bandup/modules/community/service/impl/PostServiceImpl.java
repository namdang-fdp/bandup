package com.bandup.modules.community.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.community.dto.request.ListMyPostsRequest;
import com.bandup.modules.community.dto.request.SavePostRequest;
import com.bandup.modules.community.dto.request.SendPostRequest;
import com.bandup.modules.community.dto.response.MyPostResponse;
import com.bandup.modules.community.dto.response.PostDraftResponse;
import com.bandup.modules.community.dto.response.PostReactionsResponse;
import com.bandup.modules.community.entity.Post;
import com.bandup.modules.community.entity.PostReview;
import com.bandup.modules.community.entity.PostTag;
import com.bandup.modules.community.entity.RichNode;
import com.bandup.modules.community.entity.Tag;
import com.bandup.modules.community.enumType.PostProblem;
import com.bandup.modules.community.enumType.PostReviewAction;
import com.bandup.modules.community.enumType.PostStatus;
import com.bandup.modules.community.enumType.PostVisibility;
import com.bandup.modules.community.exception.CommunityError;
import com.bandup.modules.community.mapper.PostMapper;
import com.bandup.modules.community.policy.MarkdownPolicy;
import com.bandup.modules.community.policy.MarkdownPolicy.RefusedMarkdown;
import com.bandup.modules.community.policy.RichTextPolicy;
import com.bandup.modules.community.repository.PostImageRepository;
import com.bandup.modules.community.repository.PostPublicationRepository;
import com.bandup.modules.community.repository.PostRepository;
import com.bandup.modules.community.repository.PostReviewRepository;
import com.bandup.modules.community.repository.TagRepository;
import com.bandup.modules.community.service.BlogService;
import com.bandup.modules.community.service.PostPictureService;
import com.bandup.modules.community.service.PostPictureService.Stored;
import com.bandup.modules.community.service.PostPublishingService;
import com.bandup.modules.community.service.PostService;
import com.bandup.modules.identity.api.IdentityApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PostServiceImpl implements PostService {
    private static final RateLimit SUBMIT_LIMIT = new RateLimit("post-submit", 5, 10);
    private static final PostReactionsResponse NO_REACTIONS = new PostReactionsResponse(0, 0);
    private static final int MAX_UNPUBLISHED = 20;
    private static final int MAX_IN_REVIEW = 3;
    private static final int MIN_TITLE = 10;
    private static final int MIN_TEXT = 300;

    PostRepository posts;
    PostPublicationRepository publications;
    PostReviewRepository reviews;
    PostImageRepository images;
    TagRepository tags;
    PostPublishingService publishing;
    PostPictureService pictures;
    BlogService blog;
    IdentityApi identity;
    RateLimiter limiter;
    PostMapper mapper;

    @Override
    @Transactional(readOnly = true)
    public Page<MyPostResponse> listMine(UUID actorId, ListMyPostsRequest request) {
        return describe(
                posts.findMine(
                        actorId, request.status(), PageRequest.of(request.page(), request.size())));
    }

    @Override
    @Transactional(readOnly = true)
    public Page<MyPostResponse> listSubmitted(ListMyPostsRequest request) {
        return describe(
                posts.findSubmitted(
                        request.status(),
                        request.title(),
                        PageRequest.of(request.page(), request.size())));
    }

    private Page<MyPostResponse> describe(Page<Post> page) {
        var ids = page.map(Post::getId).getContent();
        var published = publications.findPublic(ids);
        var names = identity.displayNames(page.map(Post::getAuthorId).toSet());
        var steps =
                reviews.findLast(ids).stream()
                        .collect(
                                Collectors.toMap(
                                        PostReview::getPostId,
                                        step -> mapper.toResponse(step, null)));
        var reactions = blog.reactions(ids);
        var comments = blog.commentCounts(ids);
        return page.map(post ->
                mapper.toMine(
                        post,
                        published.contains(post.getId()),
                        names.getOrDefault(post.getAuthorId(), ""),
                        steps.get(post.getId()),
                        reactions.getOrDefault(post.getId(), NO_REACTIONS).total(),
                        comments.getOrDefault(post.getId(), 0L)));
    }

    // shortcut: two calls at once may pass a limit by one, lock per author if that matters.
    @Override
    @Transactional
    public PostDraftResponse create(UUID actorId) {
        var blank = posts.findFirstByAuthorIdAndStatusAndEditVersion(actorId, PostStatus.DRAFT, 0);
        if (blank.isPresent()) return describe(blank.get(), false);
        requireRoom(actorId);
        return describe(posts.saveAndFlush(new Post(actorId)), false);
    }

    @Override
    @Transactional(readOnly = true)
    public PostDraftResponse get(UUID actorId, UUID postId) {
        return describe(own(posts.findById(postId), actorId), false);
    }

    @Override
    @Transactional(readOnly = true)
    public PostDraftResponse getSubmitted(UUID postId) {
        return posts.findById(postId)
                .filter(post ->
                        post.getStatus() != PostStatus.DRAFT || publications.existsById(postId))
                .map(post -> describe(post, true))
                .orElseThrow(PostServiceImpl::notFound);
    }

    @Override
    @Transactional
    public PostDraftResponse save(
            UUID actorId, UUID postId, int editVersion, SavePostRequest request) {
        var post = own(posts.findLockedById(postId), actorId);
        if (post.getStatus() == PostStatus.IN_REVIEW) throw notEditable();
        if (post.getEditVersion() != editVersion)
            throw new ApiException(CommunityError.POST_CHANGED, null);
        var content = RichTextPolicy.read(request.content());
        requireOwnPictures(post, content, request.coverImageId());
        post.setTitle(request.title());
        post.setContent(content);
        post.setTagIds(List.copyOf(request.tagIds()));
        post.setCoverImageId(request.coverImageId());
        post.setVisibility(request.visibility());
        // Before anything is flushed: a private article cannot be PUBLISHED.
        post.setStatus(PostStatus.DRAFT);
        if (request.visibility() == PostVisibility.ONLY_ME && publications.existsById(postId)) {
            publishing.retract(post);
            reviews.save(new PostReview(postId, PostReviewAction.UNPUBLISH, actorId, null));
        }
        return change(post, PostStatus.DRAFT);
    }

    @Override
    @Transactional
    public void delete(UUID actorId, UUID postId) {
        var post = own(posts.findLockedById(postId), actorId);
        pictures.deleteAllBut(postId, Set.of());
        posts.delete(post);
    }

    @Override
    @Transactional
    public PostDraftResponse submit(UUID actorId, UUID postId) {
        var post = own(posts.findLockedById(postId), actorId);
        if (post.getStatus() != PostStatus.DRAFT) throw notEditable();
        requireReady(post, true);
        limiter.check(SUBMIT_LIMIT, actorId);
        reviews.save(new PostReview(postId, PostReviewAction.SUBMIT, actorId, null));
        return change(post, PostStatus.IN_REVIEW);
    }

    private void requireReady(Post post, boolean limited) {
        var problems = problems(post);
        if (!problems.isEmpty())
            throw new ApiException(CommunityError.POST_INCOMPLETE, Map.of("problems", problems));
        if (limited
                && posts.countByAuthorIdAndStatus(post.getAuthorId(), PostStatus.IN_REVIEW)
                        >= MAX_IN_REVIEW)
            throw new ApiException(CommunityError.TOO_MANY_IN_REVIEW, null);
    }

    @Override
    @Transactional
    public boolean createFromIntake(
            UUID authorId,
            boolean limited,
            UUID itemId,
            SendPostRequest data,
            Map<String, Stored> pictures) {
        if (posts.existsByIntakeItemId(itemId)) return false;
        if (limited) requireRoom(authorId);
        var post = new Post(authorId);
        post.setIntakeItemId(itemId);
        // Its pictures refer to it.
        posts.saveAndFlush(post);
        fill(post, data, pictures);
        // An article nobody typed into is handed out again as the next new one.
        post.changed();
        posts.saveAndFlush(post);
        return true;
    }

    private void fill(Post post, SendPostRequest data, Map<String, Stored> pictures) {
        Map<String, UUID> ids = new HashMap<>();
        for (var image : images.findByPostIdOrderById(post.getId()))
            ids.put(image.getId().toString(), image.getId());
        pictures.forEach((key, file) -> ids.put(key, images.save(file.of(post.getId())).getId()));
        try {
            post.setContent(MarkdownPolicy.read(data.markdown(), ids::get));
        } catch (RefusedMarkdown e) {
            throw new ApiException(CommunityError.CONTENT_REFUSED, null);
        }
        var cover = data.cover() == null ? null : ids.get(data.cover());
        if (data.cover() != null && cover == null)
            throw new ApiException(CommunityError.CONTENT_REFUSED, null);
        post.setCoverImageId(cover);
        post.setTitle(data.title());
        post.setTagIds(
                tags.findAll().stream()
                        .filter(tag -> data.tags().contains(tag.getSlug()))
                        .map(Tag::getId)
                        .toList());
    }

    @Override
    @Transactional(readOnly = true)
    public SendPostRequest toRequest(UUID authorId, UUID postId) {
        return toRequest(own(posts.findById(postId), authorId));
    }

    private SendPostRequest toRequest(Post post) {
        var slugs = tags.findAllById(post.getTagIds()).stream().map(Tag::getSlug).sorted().toList();
        return MarkdownPolicy.write(post.getContent())
                .map(markdown ->
                        new SendPostRequest(
                                post.getTitle(),
                                markdown,
                                slugs,
                                Objects.toString(post.getCoverImageId(), null)))
                .orElse(null);
    }

    @Override
    @Transactional
    public boolean replaceFromIntake(
            UUID authorId,
            UUID postId,
            SendPostRequest before,
            SendPostRequest data,
            Map<String, Stored> files) {
        var post = own(posts.findLockedById(postId), authorId);
        boolean waits = post.getStatus() == PostStatus.IN_REVIEW;
        if (!waits && post.getStatus() != PostStatus.DRAFT
                || publications.existsById(postId)
                || !before.equals(toRequest(post))) return false;
        fill(post, data, files);
        if (waits) {
            requireReady(post, false);
            reviews.save(new PostReview(postId, PostReviewAction.WITHDRAW, authorId, null));
            reviews.save(new PostReview(postId, PostReviewAction.SUBMIT, authorId, null));
        }
        post.changed();
        posts.saveAndFlush(post);
        pictures.deleteAllBut(postId, used(post.getContent(), post.getCoverImageId()));
        return true;
    }

    @Override
    @Transactional
    public void submitFromIntake(UUID authorId, boolean limited, UUID postId) {
        var post = own(posts.findLockedById(postId), authorId);
        if (post.getStatus() != PostStatus.DRAFT) return;
        requireReady(post, limited);
        reviews.save(new PostReview(postId, PostReviewAction.SUBMIT, authorId, null));
        change(post, PostStatus.IN_REVIEW);
    }

    private void requireRoom(UUID authorId) {
        if (posts.countUnpublished(authorId) >= MAX_UNPUBLISHED)
            throw new ApiException(CommunityError.TOO_MANY_POSTS, null);
    }

    @Override
    @Transactional
    public PostDraftResponse withdraw(UUID actorId, UUID postId) {
        var post = own(posts.findLockedById(postId), actorId);
        if (post.getStatus() != PostStatus.IN_REVIEW) throw notEditable();
        reviews.save(new PostReview(postId, PostReviewAction.WITHDRAW, actorId, null));
        return change(post, PostStatus.DRAFT);
    }

    @Override
    @Transactional
    public PostDraftResponse discard(UUID actorId, UUID postId) {
        var post = own(posts.findLockedById(postId), actorId);
        if (post.getStatus() != PostStatus.DRAFT) throw notEditable();
        var live = publications.findById(postId).orElseThrow(PostServiceImpl::notEditable);
        post.setTitle(live.getTitle());
        post.setContent(live.getContent());
        post.setCoverImageId(live.getCoverImageId());
        post.setVisibility(PostVisibility.EVERYONE);
        post.setTagIds(tags.findByPosts(List.of(postId)).stream().map(PostTag::getTagId).toList());
        return change(post, PostStatus.PUBLISHED);
    }

    private PostDraftResponse change(Post post, PostStatus status) {
        post.setStatus(status);
        post.changed();
        // Flushed, so the response carries the time the database keeps.
        return describe(posts.saveAndFlush(post), false);
    }

    private PostDraftResponse describe(Post post, boolean forReviewer) {
        var steps = reviews.findByPostIdOrderById(post.getId());
        var people = new HashSet<>(Set.of(post.getAuthorId()));
        if (forReviewer) steps.forEach(step -> people.add(step.getActorId()));
        var names = identity.displayNames(people);
        return mapper.toDraft(
                post,
                publications.existsById(post.getId()),
                names.getOrDefault(post.getAuthorId(), ""),
                pictures.list(post.getId()),
                problems(post),
                steps.stream()
                        .map(step ->
                                mapper.toResponse(
                                        step, forReviewer ? names.get(step.getActorId()) : null))
                        .toList());
    }

    private List<PostProblem> problems(Post post) {
        var problems = problems(post.getTitle(), post.getContent());
        if (tags.findAllById(post.getTagIds()).isEmpty()) problems.add(PostProblem.TAG_MISSING);
        if (post.getVisibility() != PostVisibility.EVERYONE)
            problems.add(PostProblem.NOT_FOR_EVERYONE);
        return problems;
    }

    /** What the words alone can be missing. */
    static List<PostProblem> problems(String title, RichNode content) {
        List<PostProblem> problems = new ArrayList<>();
        if (title.codePointCount(0, title.length()) < MIN_TITLE)
            problems.add(PostProblem.TITLE_LENGTH);
        if (RichTextPolicy.text(content).length() < MIN_TEXT) problems.add(PostProblem.TEXT_SHORT);
        return problems;
    }

    private static Set<UUID> used(RichNode content, UUID cover) {
        return Stream.concat(RichTextPolicy.imageIds(content).stream(), Stream.ofNullable(cover))
                .collect(Collectors.toSet());
    }

    private void requireOwnPictures(Post post, RichNode content, UUID cover) {
        var used = used(content, cover);
        images.findByPostIdOrderById(post.getId()).forEach(image -> used.remove(image.getId()));
        if (!used.isEmpty())
            throw new ApiException(
                    CommunityError.CONTENT_REFUSED, Map.of("reason", "IMAGE", "path", "content"));
    }

    /** Someone else's article looks like one that does not exist. */
    private static Post own(Optional<Post> post, UUID actorId) {
        return post.filter(p -> p.getAuthorId().equals(actorId))
                .orElseThrow(PostServiceImpl::notFound);
    }

    private static ApiException notEditable() {
        return new ApiException(CommunityError.POST_NOT_EDITABLE, null);
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
