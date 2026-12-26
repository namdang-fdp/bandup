package com.bandup.modules.community.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.community.dto.request.AddCommentRequest;
import com.bandup.modules.community.dto.request.BlogReportRequest;
import com.bandup.modules.community.dto.request.EditCommentRequest;
import com.bandup.modules.community.dto.request.ListCommentsRequest;
import com.bandup.modules.community.dto.request.ListPageRequest;
import com.bandup.modules.community.dto.response.CommentResponse;
import com.bandup.modules.community.dto.response.CommentThreadResponse;
import com.bandup.modules.community.service.BlogReportService;
import com.bandup.modules.community.service.CommentService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1, version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(
        name = "Comments",
        description =
                "Below articles, and below tests for whoever submitted the part a comment is about. Two learners, one of whom blocked the other, never see each other's comments.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class CommentController {
    CommentService comments;
    BlogReportService reports;

    @GetMapping("/blog/posts/{postId}/comments")
    @PreAuthorize("permitAll()")
    @Operation(
            summary = "List comments below an article",
            description =
                    "Also for visitors, who see the names only and for whom open says whether comments are locked. With up to three answers each. A comment that is gone keeps its place while it has answers.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of comments"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not public")
    })
    public ApiResponse<CommentThreadResponse> onPost(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId,
            @Valid @ModelAttribute @ParameterObject ListCommentsRequest request) {
        return ApiResponse.ok(comments.onPost(actor, postId, request));
    }

    @PostMapping("/blog/posts/{postId}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('blog:write')")
    @Operation(
            summary = "Comment on an article",
            description =
                    "Or answer a comment there. 6 a minute, 100 a day. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The comment"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST or TOO_MANY_LINKS"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "The article is not public, or the comment to answer is gone"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "COMMENTS_CLOSED")
    })
    public ApiResponse<CommentResponse> addToPost(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId,
            @Valid @RequestBody AddCommentRequest request) {
        return ApiResponse.ok(comments.addToPost(actor, postId, request));
    }

    @GetMapping("/tests/{testId}/comments")
    @Operation(
            summary = "List comments below a test",
            description =
                    "Of all its versions, but only about parts the reader submitted: others may give answers away.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of comments"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "COMMENTS_NEED_ATTEMPT"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No such test")
    })
    public ApiResponse<CommentThreadResponse> onTest(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId,
            @Valid @ModelAttribute @ParameterObject ListCommentsRequest request) {
        return ApiResponse.ok(comments.onTest(actor, testId, request));
    }

    @PostMapping("/tests/{testId}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('blog:write')")
    @Operation(
            summary = "Comment on a part of a test",
            description =
                    "Or answer a comment there. 6 a minute, 100 a day. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The comment"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description =
                        "INVALID_REQUEST, also without partCode and parentId, or TOO_MANY_LINKS"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description =
                        "COMMENTS_NEED_ATTEMPT, or a missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No such test, or the comment to answer is gone")
    })
    public ApiResponse<CommentResponse> addToTest(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId,
            @Valid @RequestBody AddCommentRequest request) {
        return ApiResponse.ok(comments.addToTest(actor, testId, request));
    }

    @GetMapping("/comments/{commentId}/replies")
    @PreAuthorize("permitAll()")
    @Operation(
            summary = "List all answers to a comment",
            description = "Oldest first. Visitors read those below articles.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of answers"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "COMMENTS_NEED_ATTEMPT"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No such comment for this reader")
    })
    public ApiResponse<List<CommentResponse>> answers(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID commentId,
            @Valid @ModelAttribute @ParameterObject ListPageRequest request) {
        var page = comments.answers(actor, commentId, request);
        return ApiResponse.ok(
                page.getContent(),
                new PageResponse(page.getNumber(), page.getSize(), page.getTotalElements()));
    }

    @PutMapping("/comments/{commentId}")
    @PreAuthorize("hasAuthority('blog:write')")
    @Operation(
            summary = "Change the own comment",
            description = "Everyone sees that it was changed. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The comment"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST or TOO_MANY_LINKS"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not yours, hidden or gone"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "COMMENTS_CLOSED")
    })
    public ApiResponse<CommentResponse> edit(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID commentId,
            @Valid @RequestBody EditCommentRequest request) {
        return ApiResponse.ok(comments.edit(actor, commentId, request.text()));
    }

    @DeleteMapping("/comments/{commentId}")
    @Operation(
            summary = "Delete the own comment",
            description =
                    "The words are gone for good. An empty place stays while there are answers. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Deleted"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not yours or gone")
    })
    public ApiResponse<Void> delete(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID commentId) {
        comments.delete(actor.id(), commentId);
        return ApiResponse.ok(null);
    }

    @PostMapping("/comments/{commentId}/reports")
    @Operation(
            summary = "Report a comment",
            description =
                    "Reviewers see it. Reporting it again changes nothing. 20 reports a day. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Reported"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST, also for the own comment"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No such comment for this reader")
    })
    public ApiResponse<Void> report(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID commentId,
            @Valid @RequestBody BlogReportRequest request) {
        reports.reportComment(actor, commentId, request);
        return ApiResponse.ok(null);
    }
}
