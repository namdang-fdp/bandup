package com.bandup.modules.vocabulary.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.vocabulary.dto.request.FindSharedWordsRequest;
import com.bandup.modules.vocabulary.dto.request.ListSharedDecksRequest;
import com.bandup.modules.vocabulary.dto.request.ReportDeckRequest;
import com.bandup.modules.vocabulary.dto.response.DeckFlagReceiptResponse;
import com.bandup.modules.vocabulary.dto.response.DeckResponse;
import com.bandup.modules.vocabulary.dto.response.SharedDeckResponse;
import com.bandup.modules.vocabulary.dto.response.SharedDeckSummaryResponse;
import com.bandup.modules.vocabulary.dto.response.SharedWordResponse;
import com.bandup.modules.vocabulary.service.DeckFlagService;
import com.bandup.modules.vocabulary.service.DeckReviewService;
import com.bandup.modules.vocabulary.service.DeckService;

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
@RequestMapping(path = ApiConfiguration.V1 + "/shared-decks", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(
        name = "Shared decks",
        description =
                "Word decks for everybody. Learners study a copy of their own. A deck gets here through a review: POST /decks/{deckId}/submit.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SharedDeckController {
    DeckService decks;
    DeckReviewService reviews;
    DeckFlagService flags;

    @GetMapping
    @Operation(
            summary = "List shared decks",
            description = "Newest first. meta holds page, size, total.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of decks"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid query, kind, page or size"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<List<SharedDeckSummaryResponse>> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @ModelAttribute @ParameterObject ListSharedDecksRequest request) {
        var found = decks.listShared(actor.id(), request);
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }

    @GetMapping("/words")
    @Operation(
            summary = "Find words in shared decks",
            description =
                    "At most 20, the closest first. A word is there once for each deck it is in.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The words, each with its deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "No query, or an invalid one"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<List<SharedWordResponse>> findWords(
            @Valid @ModelAttribute @ParameterObject FindSharedWordsRequest request) {
        return ApiResponse.ok(decks.findSharedWords(request));
    }

    @GetMapping("/{deckId}")
    @Operation(
            summary = "Read a shared deck",
            description =
                    "With all its cards, where they come from, and the part of a test I can read them in.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck, or not shared")
    })
    public ApiResponse<SharedDeckResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId) {
        return ApiResponse.ok(decks.getShared(actor.id(), deckId));
    }

    @PostMapping("/{deckId}/copy")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Copy a shared deck",
            description =
                    "Makes a deck of my own with the same cards and no progress. Later changes to the shared deck do not reach it. Every call makes one more copy. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "My new deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck, or not shared"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TOO_MANY_DECKS"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Wrote too fast")
    })
    public ApiResponse<DeckResponse> copy(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId) {
        return ApiResponse.ok(decks.copyShared(actor.id(), deckId));
    }

    @DeleteMapping("/{deckId}")
    @Operation(
            summary = "Take my deck out of the library",
            description =
                    "At once. My deck stays with me, and copies stay with their learners. Reviewers use /admin/decks. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Taken out; there is no data"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "DECK_NOT_SHARED")
    })
    public ApiResponse<Void> unshare(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId) {
        reviews.unshare(actor.id(), deckId);
        return ApiResponse.ok(null);
    }

    @PostMapping("/{deckId}/flags")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Report a shared deck",
            description =
                    "Reviewers read it; the owner learns nothing. The same report again changes nothing while the first is open. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "Received"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Unknown reason, or a note over 500 characters"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck, or not shared"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED")
    })
    public ApiResponse<DeckFlagReceiptResponse> report(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId,
            @Valid @RequestBody ReportDeckRequest request) {
        return ApiResponse.ok(flags.report(actor.id(), deckId, request));
    }
}
