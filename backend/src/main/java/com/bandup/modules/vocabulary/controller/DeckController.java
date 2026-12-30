package com.bandup.modules.vocabulary.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.vocabulary.dto.request.AddVocabItemsRequest;
import com.bandup.modules.vocabulary.dto.request.CreateDeckCoverUploadRequest;
import com.bandup.modules.vocabulary.dto.request.CreateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.ListDecksRequest;
import com.bandup.modules.vocabulary.dto.request.ReviewItemsRequest;
import com.bandup.modules.vocabulary.dto.request.SaveDeckCoverRequest;
import com.bandup.modules.vocabulary.dto.request.SaveMatchRecordRequest;
import com.bandup.modules.vocabulary.dto.request.UpdateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.VocabItemRequest;
import com.bandup.modules.vocabulary.dto.response.DeckCoverUploadResponse;
import com.bandup.modules.vocabulary.dto.response.DeckResponse;
import com.bandup.modules.vocabulary.dto.response.DeckReviewResponse;
import com.bandup.modules.vocabulary.dto.response.DeckSummaryResponse;
import com.bandup.modules.vocabulary.dto.response.MatchRecordResponse;
import com.bandup.modules.vocabulary.dto.response.VocabItemResponse;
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
@RequestMapping(path = ApiConfiguration.V1 + "/decks", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(name = "Decks", description = "My word decks. Others see one only while it is shared.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeckController {
    DeckService decks;
    DeckReviewService reviews;

    @GetMapping
    @Operation(
            summary = "List my decks",
            description = "Newest first. meta holds page, size, total.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of decks"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid query, page or size"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<List<DeckSummaryResponse>> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @ModelAttribute @ParameterObject ListDecksRequest request) {
        var found = decks.list(actor.id(), request);
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Create a deck",
            description = "Can bring its first cards along. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The new deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body; nothing was saved"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TOO_MANY_DECKS"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Wrote too fast")
    })
    public ApiResponse<DeckResponse> create(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody CreateDeckRequest request) {
        return ApiResponse.ok(decks.create(actor.id(), request));
    }

    @GetMapping("/{deckId}")
    @Operation(summary = "Read my deck", description = "With all its cards.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck, or not yours")
    })
    public ApiResponse<DeckResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId) {
        return ApiResponse.ok(decks.get(actor.id(), deckId));
    }

    @PutMapping("/{deckId}")
    @Operation(
            summary = "Rename my deck",
            description =
                    "Replaces title, description and topic, and keeps the cards. kind and source change only when they are sent. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck, or not yours")
    })
    public ApiResponse<DeckResponse> update(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId,
            @Valid @RequestBody UpdateDeckRequest request) {
        return ApiResponse.ok(decks.update(actor.id(), deckId, request));
    }

    @DeleteMapping("/{deckId}")
    @Operation(
            summary = "Delete my deck",
            description =
                    "Takes its cards and their review history along, for good. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Deleted; there is no data"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck, or not yours")
    })
    public ApiResponse<Void> delete(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId) {
        decks.delete(actor.id(), deckId);
        return ApiResponse.ok(null);
    }

    @PostMapping("/{deckId}/items")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Add cards to my deck",
            description = "Saves all of them or none. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The new cards, in the order sent"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body; nothing was saved"),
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
                description = "DECK_FULL"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Wrote too fast")
    })
    public ApiResponse<List<VocabItemResponse>> addItems(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId,
            @Valid @RequestBody AddVocabItemsRequest request) {
        return ApiResponse.ok(decks.addItems(actor.id(), deckId, request));
    }

    @PutMapping("/{deckId}/items/{itemId}")
    @Operation(
            summary = "Edit a card",
            description =
                    "Replaces the whole card; fields left out become empty. Its review history stays. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The card"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck or card, or not yours")
    })
    public ApiResponse<VocabItemResponse> updateItem(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId,
            @PathVariable UUID itemId,
            @Valid @RequestBody VocabItemRequest request) {
        return ApiResponse.ok(decks.updateItem(actor.id(), deckId, itemId, request));
    }

    @DeleteMapping("/{deckId}/items/{itemId}")
    @Operation(
            summary = "Delete a card",
            description =
                    "Takes its review history along, for good. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Deleted; there is no data"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck or card, or not yours")
    })
    public ApiResponse<Void> deleteItem(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId,
            @PathVariable UUID itemId) {
        decks.deleteItem(actor.id(), deckId, itemId);
        return ApiResponse.ok(null);
    }

    @PostMapping("/{deckId}/reviews")
    @Operation(
            summary = "Record answers",
            description =
                    "Up to 100 answers in the order they were given. Records all of them or none; send them in batches. An answerId that was already recorded is skipped, so a batch without a reply can be sent again. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The answered cards with their new progress, in deck order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body; nothing was recorded"),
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
                description =
                        "CARDS_GONE; details.itemIds are the cards that are not in this deck. Nothing was recorded"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Wrote too fast")
    })
    public ApiResponse<List<VocabItemResponse>> review(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId,
            @Valid @RequestBody ReviewItemsRequest request) {
        return ApiResponse.ok(decks.review(actor.id(), deckId, request));
    }

    @PutMapping("/{deckId}/match-record")
    @Operation(
            summary = "Save my matching time",
            description =
                    "The time of one finished game, measured by the browser. Kept only when it beats my best on this deck, so it is safe to repeat. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "My best time"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Under three seconds or over an hour"),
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
                responseCode = "429",
                description = "Wrote too fast")
    })
    public ApiResponse<MatchRecordResponse> saveMatchRecord(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId,
            @Valid @RequestBody SaveMatchRecordRequest request) {
        return ApiResponse.ok(decks.saveMatchRecord(actor.id(), deckId, request));
    }

    @PostMapping("/uploads")
    @PreAuthorize("hasAuthority('content:publish')")
    @Operation(
            summary = "Prepare a deck picture upload",
            description =
                    "Returns a form, valid for 10 minutes, that posts one PNG, JPEG or WebP of at most 5 MB straight to storage. At most 10 a minute and 100 a day. Needs content:publish, Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Signed form"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Another type of file"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "No content:publish, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED with details.retryAfterSeconds"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<DeckCoverUploadResponse> createCoverUpload(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody CreateDeckCoverUploadRequest request) {
        return ApiResponse.ok(decks.createCoverUpload(actor.id(), request));
    }

    @PutMapping("/{deckId}/cover")
    @PreAuthorize("hasAuthority('content:publish')")
    @Operation(
            summary = "Set the picture of my deck",
            description =
                    "Replaces the one before. Learners who copy the shared deck get it along. Needs content:publish, Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Not a PNG, JPEG or WebP of at most 5 MB"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "No content:publish, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck, or not yours, or nothing was uploaded under this key"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<DeckResponse> saveCover(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId,
            @Valid @RequestBody SaveDeckCoverRequest request) {
        return ApiResponse.ok(decks.saveCover(actor.id(), deckId, request));
    }

    @DeleteMapping("/{deckId}/cover")
    @PreAuthorize("hasAuthority('content:publish')")
    @Operation(
            summary = "Remove the picture of my deck",
            description =
                    "Copies keep it. Also succeeds without one. Needs content:publish, Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "No content:publish, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck, or not yours")
    })
    public ApiResponse<DeckResponse> deleteCover(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId) {
        return ApiResponse.ok(decks.deleteCover(actor.id(), deckId));
    }

    @PostMapping("/{deckId}/submit")
    @Operation(
            summary = "Ask to share my deck",
            description =
                    "Takes a copy of the deck as it is now. Once a reviewer publishes it, everybody sees that copy, without my name. I can go on changing my deck, and submit it again later. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The recorded step"),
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
                description = "DECK_EMPTY or DECK_IN_REVIEW"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED")
    })
    public ApiResponse<DeckReviewResponse> submit(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId) {
        return ApiResponse.ok(reviews.submit(actor.id(), deckId));
    }

    @PostMapping("/{deckId}/withdraw")
    @Operation(
            summary = "Take my deck back from review",
            description = "What learners see already stays. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The recorded step"),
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
                description = "DECK_NOT_IN_REVIEW")
    })
    public ApiResponse<DeckReviewResponse> withdraw(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId) {
        return ApiResponse.ok(reviews.withdraw(actor.id(), deckId));
    }

    @GetMapping("/{deckId}/reviews")
    @Operation(
            summary = "Read what became of my deck",
            description =
                    "Every step oldest first, with what reviewers wrote but not who they are.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "All steps"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown deck, or not yours")
    })
    public ApiResponse<List<DeckReviewResponse>> history(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID deckId) {
        return ApiResponse.ok(reviews.myHistory(actor.id(), deckId));
    }
}
