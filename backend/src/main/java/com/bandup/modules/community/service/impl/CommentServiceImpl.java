package com.bandup.modules.community.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.community.dto.request.AddCommentRequest;
import com.bandup.modules.community.dto.request.ListCommentsRequest;
import com.bandup.modules.community.dto.request.ListPageRequest;
import com.bandup.modules.community.dto.response.CommentAuthorResponse;
import com.bandup.modules.community.dto.response.CommentResponse;
import com.bandup.modules.community.dto.response.CommentThreadResponse;
import com.bandup.modules.community.entity.Comment;
import com.bandup.modules.community.entity.Post;
import com.bandup.modules.community.entity.Tally;
import com.bandup.modules.community.enumType.CommentOrder;
import com.bandup.modules.community.enumType.CommentState;
import com.bandup.modules.community.event.CommentAddedEvent;
import com.bandup.modules.community.exception.CommunityError;
import com.bandup.modules.community.mapper.CommentMapper;
import com.bandup.modules.community.repository.BlockRepository;
import com.bandup.modules.community.repository.CommentRepository;
import com.bandup.modules.community.repository.PostPublicationRepository;
import com.bandup.modules.community.repository.PostRepository;
import com.bandup.modules.community.repository.ReportRepository;
import com.bandup.modules.community.service.CommentService;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.identity.api.dto.LearnerCard;
import com.bandup.modules.practice.api.PracticeApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class CommentServiceImpl implements CommentService {
    private static final RateLimit LIMIT = new RateLimit("comment", 6, 100);
    private static final int MAX_LINKS = 2;
    private static final Pattern LINK = Pattern.compile("(?i)https?://|\\bwww\\.");

    /** Keeps lists for NOT IN from being empty. */
    private static final UUID NOBODY = new UUID(0, 0);

    /** Who reads, and whose comments they must not see. */
    private record Reader(UUID id, boolean all, Set<UUID> unseen) {}

    /** Somebody without an account. */
    private static final Reader VISITOR = new Reader(NOBODY, false, Set.of(NOBODY));

    CommentRepository comments;
    PostRepository posts;
    PostPublicationRepository publications;
    BlockRepository blocks;
    ReportRepository reports;
    ContentApi content;
    PracticeApi practice;
    IdentityApi identity;
    RateLimiter limiter;
    CommentMapper mapper;
    ApplicationEventPublisher events;

    @Override
    @Transactional(readOnly = true)
    public CommentThreadResponse onPost(Principal actor, UUID postId, ListCommentsRequest request) {
        var post = publicPost(postId);
        var reader = reader(actor);
        var page =
                comments.findOnPost(
                        postId, reader.id(), reader.all(), reader.unseen(), pageable(request));
        boolean open =
                actor == null
                        ? !post.isCommentsLocked()
                        : mayWrite(actor) && isOpen(post, actor.id());
        return thread(page, open, List.of(), reader, null);
    }

    @Override
    @Transactional(readOnly = true)
    public CommentThreadResponse onTest(Principal actor, UUID testId, ListCommentsRequest request) {
        var versions = content.versions(testId);
        var parts = submitted(actor.id(), versions);
        var reader = reader(actor);
        var page =
                comments.findOnTests(
                        versions,
                        parts,
                        reader.id(),
                        reader.all(),
                        reader.unseen(),
                        pageable(request));
        return thread(page, mayWrite(actor), parts.stream().sorted().toList(), reader, testId);
    }

    private CommentThreadResponse thread(
            Page<Comment> page, boolean open, List<String> parts, Reader reader, UUID testId) {
        return new CommentThreadResponse(
                open, parts, describe(page.getContent(), reader, testId), page.getTotalElements());
    }

    @Override
    @Transactional(readOnly = true)
    public Page<CommentResponse> answers(Principal actor, UUID commentId, ListPageRequest request) {
        var reader = reader(actor);
        var comment =
                comments.findById(commentId)
                        .filter(c -> !reader.unseen().contains(c.getAuthorId()))
                        .orElseThrow(CommentServiceImpl::notFound);
        if (actor != null) requireReadable(actor.id(), comment);
        else if (comment.getPostId() == null) throw needsAttempt();
        else publicPost(comment.getPostId());
        var page =
                comments.findAnswers(
                        commentId,
                        reader.id(),
                        reader.all(),
                        reader.unseen(),
                        PageRequest.of(request.page(), request.size()));
        var described =
                describe(page.getContent(), reader, comment.getTestId()).stream()
                        .collect(Collectors.toMap(CommentResponse::id, Function.identity()));
        return page.map(answer -> described.get(answer.getId()));
    }

    @Override
    @Transactional
    public CommentResponse addToPost(Principal actor, UUID postId, AddCommentRequest request) {
        var post = publicPost(postId);
        if (!isOpen(post, actor.id())) throw closed();
        var reader = reader(actor);
        var parent = parent(request.parentId(), reader, one -> postId.equals(one.getPostId()));
        requireFewLinks(request.text());
        limiter.check(LIMIT, actor.id());
        var added =
                add(Comment.onPost(postId, request.parentId(), actor.id(), request.text()), reader);
        events.publishEvent(
                new CommentAddedEvent(
                        added.id(),
                        actor.id(),
                        parent == null ? null : parent.getAuthorId(),
                        postId,
                        post.getAuthorId(),
                        post.getSlug(),
                        null,
                        // Not post.getTitle(): the author may be working on another one.
                        publications.findById(postId).orElseThrow().getTitle(),
                        added.createdAt()));
        return added;
    }

    @Override
    @Transactional
    public CommentResponse addToTest(Principal actor, UUID testId, AddCommentRequest request) {
        var versions = content.versions(testId);
        var parts = submitted(actor.id(), versions);
        var reader = reader(actor);
        var parent = parent(request.parentId(), reader, one -> versions.contains(one.getTestId()));
        String part = parent == null ? request.partCode() : parent.getPartCode();
        if (part == null) throw new ApiException(CommonError.INVALID_REQUEST, null);
        if (!parts.contains(part)) throw needsAttempt();
        requireFewLinks(request.text());
        limiter.check(LIMIT, actor.id());
        var added =
                add(
                        Comment.onTest(
                                testId, part, request.parentId(), actor.id(), request.text()),
                        reader);
        events.publishEvent(
                new CommentAddedEvent(
                        added.id(),
                        actor.id(),
                        parent == null ? null : parent.getAuthorId(),
                        null,
                        null,
                        null,
                        testId,
                        content.titles(List.of(testId)).getOrDefault(testId, ""),
                        added.createdAt()));
        return added;
    }

    private CommentResponse add(Comment comment, Reader reader) {
        // Flushed, so the response carries the time the database keeps.
        var saved = comments.saveAndFlush(comment);
        return describe(List.of(saved), reader, saved.getTestId()).getFirst();
    }

    /** Null without one. Locked, so it cannot be deleted before the answer is there. */
    private Comment parent(UUID parentId, Reader reader, Function<Comment, Boolean> sameTarget) {
        if (parentId == null) return null;
        return comments.findLockedById(parentId)
                .filter(sameTarget::apply)
                .filter(parent -> parent.getParentCommentId() == null)
                .filter(parent -> parent.state() == CommentState.VISIBLE)
                .filter(parent -> !reader.unseen().contains(parent.getAuthorId()))
                .orElseThrow(CommentServiceImpl::notFound);
    }

    @Override
    @Transactional
    public CommentResponse edit(Principal actor, UUID commentId, String text) {
        var comment =
                comments.findLockedById(commentId)
                        .filter(c -> c.getAuthorId().equals(actor.id()))
                        .filter(c -> c.state() == CommentState.VISIBLE)
                        .orElseThrow(CommentServiceImpl::notFound);
        requireReadable(actor.id(), comment);
        if (comment.getPostId() != null && !isOpen(publicPost(comment.getPostId()), actor.id()))
            throw closed();
        requireFewLinks(text);
        limiter.check(LIMIT, actor.id());
        comment.edit(text, Instant.now());
        return add(comment, reader(actor));
    }

    @Override
    @Transactional
    public void delete(UUID actorId, UUID commentId) {
        UUID parentId =
                comments.findById(commentId)
                        .filter(c -> c.getAuthorId().equals(actorId) && c.getDeletedAt() == null)
                        .orElseThrow(CommentServiceImpl::notFound)
                        .getParentCommentId();
        // Always the parent first, like whoever answers it.
        var parent = parentId == null ? null : comments.findLockedById(parentId).orElse(null);
        var comment = comments.findLockedById(commentId).orElseThrow(CommentServiceImpl::notFound);
        if (comments.existsByParentCommentId(commentId)) {
            comment.erase(Instant.now());
            return;
        }
        comments.delete(comment);
        comments.flush();
        if (parent != null
                && parent.getDeletedAt() != null
                && !comments.existsByParentCommentId(parentId)) comments.delete(parent);
    }

    @Override
    @Transactional
    public void setHidden(Principal actor, UUID commentId, boolean hidden) {
        var comment =
                comments.findLockedById(commentId)
                        .filter(c -> c.getDeletedAt() == null)
                        .orElseThrow(CommentServiceImpl::notFound);
        // Only administrators have this permission.
        if (comment.getAuthorId().equals(actor.id())
                && !actor.permissions().contains("user:manage"))
            throw new ApiException(CommunityError.OWN_POST, null);
        comment.setHidden(hidden, Instant.now());
        comments.flush();
        if (hidden) reports.resolveAbout(commentId, actor.id(), Instant.now());
    }

    @Override
    @Transactional(readOnly = true)
    public UUID authorOf(Principal actor, UUID commentId) {
        var unseen = reader(actor).unseen();
        var comment =
                comments.findById(commentId)
                        .filter(c -> c.state() == CommentState.VISIBLE)
                        .filter(c -> !unseen.contains(c.getAuthorId()))
                        .orElseThrow(CommentServiceImpl::notFound);
        requireReadable(actor.id(), comment);
        return comment.getAuthorId();
    }

    private List<CommentResponse> describe(List<Comment> found, Reader reader, UUID testId) {
        var ids = found.stream().map(Comment::getId).toList();
        var counts =
                comments.countAnswers(ids, reader.id(), reader.all(), reader.unseen()).stream()
                        .collect(Collectors.toMap(Tally::id, Tally::count));
        var answers = comments.findFirstAnswers(ids, reader.id(), reader.all(), reader.unseen());
        var cards =
                identity.learnerCards(
                        Stream.concat(found.stream(), answers.stream())
                                .map(Comment::getAuthorId)
                                .collect(Collectors.toSet()));
        var answersOf =
                answers.stream().collect(Collectors.groupingBy(Comment::getParentCommentId));
        return found.stream()
                .map(comment ->
                        describe(
                                comment,
                                reader,
                                testId,
                                cards,
                                counts.getOrDefault(comment.getId(), 0L),
                                answersOf.getOrDefault(comment.getId(), List.of()).stream()
                                        .map(answer ->
                                                describe(
                                                        answer, reader, testId, cards, 0,
                                                        List.of()))
                                        .toList()))
                .toList();
    }

    private CommentResponse describe(
            Comment comment,
            Reader reader,
            UUID testId,
            Map<UUID, LearnerCard> cards,
            long answerCount,
            List<CommentResponse> answers) {
        boolean own = comment.getAuthorId().equals(reader.id());
        var state = comment.state();
        boolean readable =
                state == CommentState.VISIBLE
                        || state == CommentState.HIDDEN && (own || reader.all());
        return new CommentResponse(
                comment.getId(),
                comment.getParentCommentId(),
                state,
                readable ? author(cards.get(comment.getAuthorId()), reader) : null,
                readable ? comment.getContent() : null,
                own,
                comment.getPartCode(),
                testId != null && !testId.equals(comment.getTestId()),
                comment.getCreatedAt(),
                readable ? comment.getEditedAt() : null,
                answerCount,
                answers);
    }

    private CommentAuthorResponse author(LearnerCard card, Reader reader) {
        return reader == VISITOR
                ? new CommentAuthorResponse(null, card.displayName(), null, null)
                : mapper.toResponse(card);
    }

    private Reader reader(Principal actor) {
        if (actor == null) return VISITOR;
        var unseen = new HashSet<>(blocks.blockedBy(actor.id()));
        unseen.addAll(blocks.blockersOf(actor.id()));
        unseen.add(NOBODY);
        return new Reader(actor.id(), actor.permissions().contains("blog:review"), unseen);
    }

    private static boolean mayWrite(Principal actor) {
        return actor.permissions().contains("blog:write");
    }

    /** Says the same for a lock and for a block, so nobody learns about a block here. */
    private boolean isOpen(Post post, UUID actorId) {
        return !post.isCommentsLocked() && !blocks.existsBetween(post.getAuthorId(), actorId);
    }

    private Post publicPost(UUID postId) {
        if (!publications.existsById(postId)) throw notFound();
        return posts.findById(postId).orElseThrow(CommentServiceImpl::notFound);
    }

    private void requireReadable(UUID actorId, Comment comment) {
        if (comment.getPostId() != null) publicPost(comment.getPostId());
        else if (!submitted(actorId, content.versions(comment.getTestId()))
                .contains(comment.getPartCode())) throw needsAttempt();
    }

    /** Never empty. */
    private Set<String> submitted(UUID actorId, Collection<UUID> versions) {
        var parts = practice.submittedParts(actorId, versions);
        if (parts.isEmpty()) throw needsAttempt();
        return parts;
    }

    private static PageRequest pageable(ListCommentsRequest request) {
        var direction =
                request.order() == CommentOrder.OLDEST ? Sort.Direction.ASC : Sort.Direction.DESC;
        return PageRequest.of(request.page(), request.size(), Sort.by(direction, "id"));
    }

    private static void requireFewLinks(String text) {
        if (LINK.matcher(text).results().count() > MAX_LINKS)
            throw new ApiException(CommunityError.TOO_MANY_LINKS, null);
    }

    private static ApiException closed() {
        return new ApiException(CommunityError.COMMENTS_CLOSED, null);
    }

    private static ApiException needsAttempt() {
        return new ApiException(CommunityError.COMMENTS_NEED_ATTEMPT, null);
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
