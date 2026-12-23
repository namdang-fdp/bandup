package com.bandup.modules.practice.dictation.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.practice.dictation.dto.request.DictationRequest;
import com.bandup.modules.practice.dictation.dto.response.DictationCheckResponse;
import com.bandup.modules.practice.dictation.dto.response.DictationClipResponse;
import com.bandup.modules.practice.dictation.dto.response.DictationDetailResponse;
import com.bandup.modules.practice.dictation.service.DictationService;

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
@RequestMapping(
        path = ApiConfiguration.V1 + "/dictations/{testId}",
        version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(
        name = "Dictation",
        description = "Write down the listening audio of a published test. Never part of a score.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DictationController {
    DictationService dictation;

    @GetMapping
    @Operation(
            summary = "List the clips of a test",
            description = "Listening audio that has a transcript, with my progress.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The clips; empty when nothing has a transcript"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown or unpublished test"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TEST_NOT_OPEN: withdrawn or replaced")
    })
    public ApiResponse<List<DictationClipResponse>> clips(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId) {
        return ApiResponse.ok(dictation.clips(actor.id(), testId));
    }

    @GetMapping("/clips/{clipId}")
    @Operation(
            summary = "Read a clip",
            description =
                    "Audio and sentence lengths. A sentence shows its text once it was tried.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The clip"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown test or clip"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TEST_NOT_OPEN: withdrawn or replaced")
    })
    public ApiResponse<DictationDetailResponse> clip(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId,
            @PathVariable UUID clipId) {
        return ApiResponse.ok(dictation.clip(actor.id(), testId, clipId));
    }

    @PostMapping("/clips/{clipId}/sentences/{index}")
    @Operation(
            summary = "Check a sentence",
            description =
                    "Compares word by word, ignoring case and punctuation, and keeps the last try. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The sentence and the comparison"),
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
                description = "Unknown test, clip or sentence"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TEST_NOT_OPEN: withdrawn or replaced")
    })
    public ApiResponse<DictationCheckResponse> check(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId,
            @PathVariable UUID clipId,
            @Parameter(description = "First is 0") @PathVariable int index,
            @Valid @RequestBody DictationRequest request) {
        return ApiResponse.ok(dictation.check(actor.id(), testId, clipId, index, request));
    }
}
