package com.bandup.modules.community.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.ClientAddress;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.community.dto.request.BlogReportRequest;
import com.bandup.modules.community.dto.request.ListPageRequest;
import com.bandup.modules.community.dto.request.PostReactionRequest;
import com.bandup.modules.community.dto.response.PostForMeResponse;
import com.bandup.modules.community.dto.response.PostSummaryResponse;
import com.bandup.modules.community.service.BlogReportService;
import com.bandup.modules.community.service.PostFeedbackService;
import com.bandup.modules.community.service.PostViewService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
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
@Tag(name = "Blog feedback", description = "Reactions, saved articles and views")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PostFeedbackController {
    PostFeedbackService feedback;
    PostViewService views;
    BlogReportService reports;

    @PostMapping("/blog/posts/{postId}/views")
    @PreAuthorize("permitAll()")
    @Operation(
            summary = "Count a view",
            description =
                    "Send it after ten seconds of reading. Works without a session. Counts everyone once a day, never the author, and keeps no trace of who it was. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Heard; says nothing about whether it counted"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not public")
    })
    public ApiResponse<Void> view(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId,
            @Parameter(hidden = true) HttpServletRequest request) {
        views.view(
                actor == null ? null : actor.id(),
                ClientAddress.of(request),
                request.getHeader("User-Agent"),
                postId);
        return ApiResponse.ok(null);
    }

    @GetMapping("/blog/posts/{postId}/me")
    @Operation(
            summary = "Read what an article is to me",
            description = "The own reaction, whether it is saved, and who wrote it.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "For this reader"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not public")
    })
    public ApiResponse<PostForMeResponse> forMe(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId) {
        return ApiResponse.ok(feedback.forMe(actor.id(), postId));
    }

    @PutMapping("/blog/posts/{postId}/reaction")
    @Operation(
            summary = "React to an article",
            description = "Replaces the reaction from before. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Set"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not public")
    })
    public ApiResponse<Void> react(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId,
            @Valid @RequestBody PostReactionRequest request) {
        feedback.react(actor.id(), postId, request.type());
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/blog/posts/{postId}/reaction")
    @Operation(summary = "Take the reaction back", description = "Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "None left, also when there was none"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token")
    })
    public ApiResponse<Void> removeReaction(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId) {
        feedback.removeReaction(actor.id(), postId);
        return ApiResponse.ok(null);
    }

    @PutMapping("/blog/posts/{postId}/saved")
    @Operation(
            summary = "Save an article for later",
            description = "Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Saved"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not public")
    })
    public ApiResponse<Void> save(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId) {
        feedback.save(actor.id(), postId);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/blog/posts/{postId}/saved")
    @Operation(summary = "Remove a saved article", description = "Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Not saved, also when it never was"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token")
    })
    public ApiResponse<Void> removeSaved(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId) {
        feedback.removeSaved(actor.id(), postId);
        return ApiResponse.ok(null);
    }

    @GetMapping("/my/saved-posts")
    @Operation(
            summary = "List saved articles",
            description = "Last saved first. Articles that are not public now are left out.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of articles"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<List<PostSummaryResponse>> listSaved(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @ModelAttribute @ParameterObject ListPageRequest request) {
        var page = feedback.listSaved(actor.id(), request);
        return ApiResponse.ok(
                page.getContent(),
                new PageResponse(page.getNumber(), page.getSize(), page.getTotalElements()));
    }

    @PostMapping("/blog/posts/{postId}/reports")
    @Operation(
            summary = "Report an article",
            description =
                    "Reviewers see it. Reporting it again changes nothing. 20 reports a day. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Reported"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST, also for the own article"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not public")
    })
    public ApiResponse<Void> report(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId,
            @Valid @RequestBody BlogReportRequest request) {
        reports.reportPost(actor, postId, request);
        return ApiResponse.ok(null);
    }
}
