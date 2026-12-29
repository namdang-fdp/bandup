package com.bandup.modules.content.catalog.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.content.catalog.dto.request.ListManagedTestsRequest;
import com.bandup.modules.content.catalog.dto.request.UpdatePartRequest;
import com.bandup.modules.content.catalog.dto.response.ManagedTestResponse;
import com.bandup.modules.content.catalog.dto.response.PreviousTestResponse;
import com.bandup.modules.content.catalog.dto.response.TestDraftResponse;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.catalog.service.TestPublishingService;
import com.bandup.modules.content.catalog.service.TestSnapshotService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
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
@RequestMapping(path = ApiConfiguration.V1 + "/admin/tests", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('content:review')")
@Tag(
        name = "Admin tests",
        description = "Tests their authors submitted. Needs content:review. Drafts stay private.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AdminTestController {
    TestDraftService drafts;
    TestPublishingService publishing;
    TestSnapshotService snapshots;

    @GetMapping
    @Operation(
            summary = "List submitted tests",
            description = "Every test but drafts, newest first. meta holds page, size, total.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of tests"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid filter, page or size"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<List<ManagedTestResponse>> list(
            @Valid @ModelAttribute @ParameterObject ListManagedTestsRequest request) {
        var found = drafts.listSubmitted(request);
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }

    @GetMapping("/{testId}")
    @Operation(
            summary = "Read a submitted test",
            description = "Any status but DRAFT, with answers, transcripts and problems.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The test"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown test, or a draft"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<TestDraftResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId) {
        return ApiResponse.ok(drafts.getSubmitted(actor.id(), testId));
    }

    @GetMapping("/{testId}/previous")
    @Operation(
            summary = "Read what a submitted test can be compared with",
            description =
                    "The submission before this one, and for a new version the test it replaces. Answers and signed links included.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Earlier versions; both null when there is none"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown test, or a draft"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<PreviousTestResponse> previous(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId) {
        return ApiResponse.ok(snapshots.previous(actor.id(), testId));
    }

    @PostMapping("/{testId}/revisions")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Start a new version of any test",
            description =
                    "Copies a published test into a draft of yours. Learners keep the published one until the new version replaces it. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The new draft"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown test, or a draft"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "TEST_NOT_EDITABLE: only a published test can be revised. TOO_MANY_DRAFTS"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<TestDraftResponse> createRevision(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId) {
        return ApiResponse.ok(
                publishing.reviseAny(actor.id(), TestDraftService.limited(actor), testId));
    }

    @PatchMapping("/{testId}/parts/{sectionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            summary = "Name a part of a published test",
            description =
                    "Sets its title and topic, clearing what is left out. Questions and answers stay. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "204",
                description = "Saved"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid title or topic"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No such part in a published test")
    })
    public void updatePart(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId,
            @PathVariable UUID sectionId,
            @Valid @RequestBody UpdatePartRequest request) {
        publishing.updatePart(actor.id(), testId, sectionId, request);
    }
}
