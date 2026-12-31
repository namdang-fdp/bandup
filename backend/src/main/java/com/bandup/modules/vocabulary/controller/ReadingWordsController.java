package com.bandup.modules.vocabulary.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.vocabulary.dto.request.AddAttemptWordsRequest;
import com.bandup.modules.vocabulary.dto.request.SaveMeaningRequest;
import com.bandup.modules.vocabulary.dto.response.AttemptWordsResponse;
import com.bandup.modules.vocabulary.dto.response.ReadingReturnResponse;
import com.bandup.modules.vocabulary.dto.response.SavedWordResponse;
import com.bandup.modules.vocabulary.service.ReadingWordsService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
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
@Tag(name = "Words of a reading", description = "What I can learn from a part I handed in.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ReadingWordsController {
    ReadingWordsService words;

    @GetMapping("/attempts/{attemptId}/words")
    @Operation(
            summary = "Read the words of my attempt",
            description =
                    "The words I saved while reading and the shared deck of each part, with the place of each word in the passage. Words become cards by themselves after submitting; ask again while one is WAITING.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The words"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown attempt, or not mine"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "ATTEMPT_NOT_SUBMITTED, or TEST_UNDER_EXAM while I take this test as a mock exam")
    })
    public ApiResponse<AttemptWordsResponse> get(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID attemptId) {
        return ApiResponse.ok(words.get(actor.id(), attemptId));
    }

    @PostMapping("/attempts/{attemptId}/words")
    @Operation(
            summary = "Add words of my attempt to my deck",
            description =
                    "One word of the shared deck of a part, or without cardId the words I saved in an attempt from before they became cards. Those that neither the shared decks nor the dictionary have are left for me to explain. Safe to repeat. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The words"),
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
                description = "Unknown attempt, or not mine, or a card of another deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "ATTEMPT_NOT_SUBMITTED, TEST_UNDER_EXAM, or DECK_FULL"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Wrote too fast")
    })
    public ApiResponse<AttemptWordsResponse> add(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID attemptId,
            @Valid @RequestBody AddAttemptWordsRequest request) {
        return ApiResponse.ok(words.add(actor.id(), attemptId, request));
    }

    @PutMapping("/saved-words/{wordId}")
    @Operation(
            summary = "Write what my word means",
            description =
                    "Makes its card, or changes the meaning on the card it has. Either way it is no longer to be checked. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The word"),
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
                description = "Unknown word, or not mine"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "DECK_FULL"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Wrote too fast")
    })
    public ApiResponse<SavedWordResponse> saveMeaning(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID wordId,
            @Valid @RequestBody SaveMeaningRequest request) {
        return ApiResponse.ok(words.saveMeaning(actor.id(), wordId, request));
    }

    @GetMapping("/reading-returns")
    @Operation(
            summary = "List parts worth doing again",
            description =
                    "I know at least 80% of the words of their deck, last handed them in a week ago or more, had something wrong, and am not doing them now.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The parts, the last one I did first"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<List<ReadingReturnResponse>> returns(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(words.returns(actor.id()));
    }
}
