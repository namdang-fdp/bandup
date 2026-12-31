package com.bandup.modules.vocabulary.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.vocabulary.dto.request.ArchiveDeckRequest;
import com.bandup.modules.vocabulary.dto.request.LinkDeckRequest;
import com.bandup.modules.vocabulary.dto.request.ListSubmittedDecksRequest;
import com.bandup.modules.vocabulary.dto.request.PublishDeckRequest;
import com.bandup.modules.vocabulary.dto.request.ReturnDeckRequest;
import com.bandup.modules.vocabulary.dto.response.SubmittedDeckResponse;
import com.bandup.modules.vocabulary.dto.response.WaitingDeckResponse;
import com.bandup.modules.vocabulary.service.DeckReadingService;
import com.bandup.modules.vocabulary.service.DeckReviewService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
@RequestMapping(path = ApiConfiguration.V1 + "/admin/decks", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('content:review')")
@Tag(
        name = "Deck review",
        description =
                "Decide which decks everybody sees. Reviewers read the copy the owner submitted, never their deck. Needs content:review.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeckReviewController {
    DeckReviewService reviews;
    DeckReadingService readings;

    @GetMapping
    @Operation(
            summary = "List decks that wait for a review",
            description = "Oldest first. meta holds page, size, total.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of decks"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid page or size"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<List<WaitingDeckResponse>> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @ModelAttribute @ParameterObject ListSubmittedDecksRequest request) {
        var found = reviews.waiting(actor.id(), request);
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }

    @GetMapping("/{deckId}")
    @Operation(
            summary = "Read a submitted deck",
            description = "The copy that waits, else the one learners see or saw.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck, or never submitted")
    })
    public ApiResponse<SubmittedDeckResponse> get(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId) {
        return ApiResponse.ok(reviews.getSubmitted(actor.id(), deckId));
    }

    @PutMapping("/{deckId}/reading")
    @PreAuthorize("hasAuthority('content:publish')")
    @Operation(
            summary = "Say which reading a deck belongs to",
            description =
                    "The part of a published test its words come from, or no part. Holds for the deck, the copy learners see and the copies they saved, and is never changed by itself again. Needs content:publish, Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Only one of the two, an unknown test, or a part it does not have"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck, or never submitted")
    })
    public ApiResponse<SubmittedDeckResponse> choose(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId,
            @Valid @RequestBody LinkDeckRequest request) {
        readings.choose(deckId, request);
        return ApiResponse.ok(reviews.getSubmitted(actor.id(), deckId));
    }

    @PostMapping("/{deckId}/publish")
    @PreAuthorize("hasAuthority('content:publish')")
    @Operation(
            summary = "Publish a submitted deck",
            description =
                    "Learners see this copy from now on, instead of an older one. Needs content:publish, Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Published; data is null"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "DECK_NOT_IN_REVIEW, DECK_OUTDATED when it was sent again, or OWN_DECK")
    })
    public ApiResponse<Void> publish(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId,
            @Valid @RequestBody PublishDeckRequest request) {
        reviews.publish(actor.id(), admin(actor), deckId, request.submissionId(), null);
        return ApiResponse.ok(null);
    }

    @PostMapping("/{deckId}/return")
    @Operation(
            summary = "Give a submitted deck back",
            description = "What learners see already stays. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Given back; data is null"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "DECK_NOT_IN_REVIEW or DECK_OUTDATED")
    })
    public ApiResponse<Void> giveBack(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId,
            @Valid @RequestBody ReturnDeckRequest request) {
        reviews.giveBack(actor.id(), deckId, request.submissionId(), request.note(), null);
        return ApiResponse.ok(null);
    }

    @PostMapping("/{deckId}/archive")
    @PreAuthorize("hasAuthority('content:publish')")
    @Operation(
            summary = "Take down a shared deck",
            description =
                    "At once. The deck stays with its owner, and copies stay with their learners. Needs content:publish, Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Taken down; data is null"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "DECK_NOT_SHARED")
    })
    public ApiResponse<Void> archive(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId,
            @Valid @RequestBody ArchiveDeckRequest request) {
        reviews.archive(actor.id(), deckId, request.note(), null);
        return ApiResponse.ok(null);
    }

    /** Only ADMIN has this permission, and only with MFA and a sign-in under 12 hours old. */
    private static boolean admin(Principal actor) {
        return actor.permissions().contains("user:manage");
    }
}
