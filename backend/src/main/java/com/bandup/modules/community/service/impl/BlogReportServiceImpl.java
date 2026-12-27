package com.bandup.modules.community.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.community.dto.request.BlogReportRequest;
import com.bandup.modules.community.dto.request.ListPageRequest;
import com.bandup.modules.community.dto.response.ReportResponse;
import com.bandup.modules.community.entity.Comment;
import com.bandup.modules.community.entity.Post;
import com.bandup.modules.community.entity.Report;
import com.bandup.modules.community.enumType.ReportStatus;
import com.bandup.modules.community.exception.CommunityError;
import com.bandup.modules.community.repository.CommentRepository;
import com.bandup.modules.community.repository.PostPublicationRepository;
import com.bandup.modules.community.repository.PostRepository;
import com.bandup.modules.community.repository.ReportRepository;
import com.bandup.modules.community.service.BlogReportService;
import com.bandup.modules.community.service.CommentService;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.identity.api.IdentityApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class BlogReportServiceImpl implements BlogReportService {
    private static final RateLimit LIMIT = new RateLimit("report", 5, 20);
    private static final Duration REPORTER_AGE = Duration.ofDays(90);

    ReportRepository reports;
    PostRepository posts;
    PostPublicationRepository publications;
    CommentRepository comments;
    CommentService commentService;
    ContentApi content;
    IdentityApi identity;
    RateLimiter limiter;

    @Override
    @Transactional
    public void reportPost(Principal actor, UUID postId, BlogReportRequest request) {
        if (!publications.existsById(postId)) throw notFound();
        requireOther(actor, posts.findById(postId).orElseThrow().getAuthorId());
        limiter.check(LIMIT, actor.id());
        reports.insertIfAbsent(
                actor.id(), postId, null, request.reason(), request.note(), Instant.now());
    }

    @Override
    @Transactional
    public void reportComment(Principal actor, UUID commentId, BlogReportRequest request) {
        requireOther(actor, commentService.authorOf(actor, commentId));
        limiter.check(LIMIT, actor.id());
        reports.insertIfAbsent(
                actor.id(), null, commentId, request.reason(), request.note(), Instant.now());
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ReportResponse> list(Principal actor, ListPageRequest request) {
        var page =
                reports.findByStatusOrderById(
                        ReportStatus.OPEN, PageRequest.of(request.page(), request.size()));
        var reported =
                comments
                        .findAllById(
                                page.stream()
                                        .map(Report::getCommentId)
                                        .filter(Objects::nonNull)
                                        .toList())
                        .stream()
                        .collect(Collectors.toMap(Comment::getId, Function.identity()));
        var articles =
                posts
                        .findAllById(
                                Stream.concat(
                                                page.stream().map(Report::getPostId),
                                                reported.values().stream().map(Comment::getPostId))
                                        .filter(Objects::nonNull)
                                        .collect(Collectors.toSet()))
                        .stream()
                        .collect(Collectors.toMap(Post::getId, Function.identity()));
        var open = publications.findPublic(articles.keySet());
        var tests =
                content.titles(
                        reported.values().stream()
                                .map(Comment::getTestId)
                                .filter(Objects::nonNull)
                                .collect(Collectors.toSet()));
        var names =
                identity.displayNames(
                        Stream.of(
                                        reported.values().stream().map(Comment::getAuthorId),
                                        articles.values().stream().map(Post::getAuthorId))
                                .flatMap(Function.identity())
                                .collect(Collectors.toSet()));
        return page.map(report -> {
            var comment = reported.get(report.getCommentId());
            var post = articles.get(comment == null ? report.getPostId() : comment.getPostId());
            // Talk about the answers waits while the reviewer takes that test as a mock exam.
            boolean sealed =
                    comment != null
                            && comment.getTestId() != null
                            && content.underExam(actor.id(), comment.getTestId());
            UUID authorId = comment == null ? post.getAuthorId() : comment.getAuthorId();
            return new ReportResponse(
                    report.getId(),
                    report.getReason(),
                    sealed ? null : report.getNote(),
                    report.getCreatedAt(),
                    authorId,
                    names.getOrDefault(authorId, ""),
                    post == null ? null : post.getId(),
                    post == null || !open.contains(post.getId()) ? null : post.getSlug(),
                    comment == null ? null : comment.getTestId(),
                    post == null ? tests.getOrDefault(comment.getTestId(), "") : post.getTitle(),
                    comment == null
                            ? null
                            : new ReportResponse.Quote(
                                    comment.getId(), sealed ? null : comment.getContent()));
        });
    }

    @Override
    @Transactional
    public void resolve(Principal actor, UUID reportId) {
        close(actor, reportId, ReportStatus.RESOLVED);
    }

    @Override
    @Transactional
    public void dismiss(Principal actor, UUID reportId) {
        close(actor, reportId, ReportStatus.DISMISSED);
    }

    @Override
    @Transactional
    public void forgetReporters(Instant now) {
        reports.forgetReporters(now.minus(REPORTER_AGE));
    }

    private void close(Principal actor, UUID reportId, ReportStatus status) {
        var report = reports.findLockedById(reportId).orElseThrow(BlogReportServiceImpl::notFound);
        if (report.getStatus() != ReportStatus.OPEN)
            throw new ApiException(CommunityError.REPORT_CLOSED, null);
        UUID authorId =
                report.getPostId() != null
                        ? posts.findById(report.getPostId()).orElseThrow().getAuthorId()
                        : comments.findById(report.getCommentId()).orElseThrow().getAuthorId();
        // Only administrators have this permission.
        if (authorId.equals(actor.id()) && !actor.permissions().contains("user:manage"))
            throw new ApiException(CommunityError.OWN_POST, null);
        report.close(status, actor.id(), Instant.now());
    }

    private static void requireOther(Principal actor, UUID authorId) {
        if (authorId.equals(actor.id())) throw new ApiException(CommonError.INVALID_REQUEST, null);
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
