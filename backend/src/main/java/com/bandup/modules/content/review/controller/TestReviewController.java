package com.bandup.modules.content.review.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.review.dto.request.PublishTestRequest;
import com.bandup.modules.content.review.dto.request.RequestChangesRequest;
import com.bandup.modules.content.review.dto.request.ReviewNoteRequest;
import com.bandup.modules.content.review.dto.response.TestReviewResponse;
import com.bandup.modules.content.review.service.TestReviewService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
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
@RequestMapping(path = ApiConfiguration.V1 + "/admin/tests", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('content:review')")
@Tag(
        name = "Test review",
        description =
                "Decide on submitted tests. Needs content:review; publishing and archiving need content:publish.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestReviewController {
    TestReviewService reviews;

    @PostMapping("/{testId}/request-changes")
    @Operation(
            summary = "Return a test to its author",
            description =
                    "The test becomes a draft again. Needs a note, the submission you read, Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The recorded step"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Missing submissionId, missing or too long note"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown test"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "TEST_NOT_EDITABLE: not in review. TEST_WITHDRAWN: the author took it back. SUBMISSION_OUTDATED: a newer submission exists")
    })
    public ApiResponse<TestReviewResponse> requestChanges(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId,
            @Valid @RequestBody RequestChangesRequest request) {
        return ApiResponse.ok(
                reviews.requestChanges(
                        actor.id(), testId, request.submissionId(), request.note(), null));
    }

    @PostMapping("/{testId}/publish")
    @PreAuthorize("hasAuthority('content:publish')")
    @Operation(
            summary = "Publish a test",
            description =
                    "Learners see it at once. A new version archives the one it replaces. Administrators may publish their own tests. Needs content:publish, Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The recorded step"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Missing submissionId"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown test"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "TEST_NOT_EDITABLE: not in review. TEST_WITHDRAWN: the author took it back. OWN_TEST: you wrote it and are not an administrator. SUBMISSION_OUTDATED: a newer submission exists. TEST_OUTDATED: the original was replaced or archived"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "422",
                description = "TEST_INVALID with details.problems")
    })
    public ApiResponse<TestReviewResponse> publish(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId,
            @Valid @RequestBody PublishTestRequest request) {
        // Only ADMIN has no limits, and only with MFA and a sign-in under 12 hours old.
        boolean admin = !TestDraftService.limited(actor);
        return ApiResponse.ok(
                reviews.publish(actor.id(), admin, testId, request.submissionId(), null));
    }

    @PostMapping("/{testId}/archive")
    @PreAuthorize("hasAuthority('content:publish')")
    @Operation(
            summary = "Archive a published test",
            description =
                    "Takes it out of the catalog. Needs a note, content:publish, Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The recorded step"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Missing or too long note"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown test"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TEST_NOT_EDITABLE: the test is not published")
    })
    public ApiResponse<TestReviewResponse> archive(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId,
            @Valid @RequestBody ReviewNoteRequest request) {
        return ApiResponse.ok(reviews.archive(actor.id(), testId, request.note(), null));
    }

    @GetMapping("/{testId}/reviews")
    @Operation(summary = "Read the review history", description = "Oldest first.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Every step, oldest first"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown test, or a draft")
    })
    public ApiResponse<List<TestReviewResponse>> history(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId) {
        return ApiResponse.ok(reviews.history(actor.id(), testId));
    }
}
