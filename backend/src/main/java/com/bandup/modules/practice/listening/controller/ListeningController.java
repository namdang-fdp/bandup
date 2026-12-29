package com.bandup.modules.practice.listening.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.practice.listening.dto.request.ListClipsRequest;
import com.bandup.modules.practice.listening.dto.request.SentenceDictationRequest;
import com.bandup.modules.practice.listening.dto.response.ClipDetailResponse;
import com.bandup.modules.practice.listening.dto.response.ClipResponse;
import com.bandup.modules.practice.listening.dto.response.OpenSentenceResponse;
import com.bandup.modules.practice.listening.dto.response.SentenceDictationResponse;
import com.bandup.modules.practice.listening.dto.response.SentenceShadowingResponse;
import com.bandup.modules.practice.listening.service.ListeningService;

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
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/listening/clips", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(
        name = "Listening practice",
        description =
                "Write down or repeat a clip sentence by sentence. Never part of an exam score.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ListeningController {
    ListeningService listening;

    @GetMapping
    @Operation(
            summary = "List clips",
            description =
                    "Lessons and the listening parts of published tests, newest first, with my progress. meta holds page, size, total.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of clips"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid filter, page or size"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<List<ClipResponse>> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @ModelAttribute @ParameterObject ListClipsRequest request) {
        var found = listening.list(actor.id(), request);
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }

    @GetMapping("/{clipId}")
    @Operation(
            summary = "Read a clip",
            description =
                    "Links to the recording and one entry per sentence. A sentence shows its text once I have a result for it.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The clip"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown clip, or its test or lesson was taken down"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<ClipDetailResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID clipId) {
        return ApiResponse.ok(listening.get(actor.id(), clipId));
    }

    @PostMapping("/{clipId}/sentences/{index}/open")
    @Operation(
            summary = "Open a sentence",
            description =
                    "What the browser needs to practise one sentence, its text included. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The sentence"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown clip or sentence, or its test or lesson was taken down")
    })
    public ApiResponse<OpenSentenceResponse> open(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID clipId,
            @Parameter(description = "First is 0") @PathVariable int index) {
        return ApiResponse.ok(listening.open(actor.id(), clipId, index));
    }

    @PostMapping("/{clipId}/sentences/{index}/dictation")
    @Operation(
            summary = "Save a written sentence",
            description =
                    "Compares word by word, ignoring case and punctuation. The server decides the score. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The result"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body, or not one entry per word"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown clip or sentence, or its test or lesson was taken down")
    })
    public ApiResponse<SentenceDictationResponse> dictation(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID clipId,
            @Parameter(description = "First is 0") @PathVariable int index,
            @Valid @RequestBody SentenceDictationRequest request) {
        return ApiResponse.ok(listening.dictation(actor.id(), clipId, index, request));
    }

    @PostMapping(path = "/{clipId}/sentences/{index}/shadowing", consumes = "audio/wav")
    @Operation(
            summary = "Score a spoken sentence",
            description =
                    "Answers within 12 seconds; do not repeat it automatically. The recording is never stored. At most 20 a minute and 50 a day. Needs Origin and X-XSRF-TOKEN.",
            requestBody =
                    @io.swagger.v3.oas.annotations.parameters.RequestBody(
                            required = true,
                            description = "PCM WAV: 16 kHz, 16-bit, mono, at most 20 seconds",
                            content =
                                    @Content(
                                            mediaType = "audio/wav",
                                            schema = @Schema(type = "string", format = "binary"))))
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The result"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Not a 16 kHz, 16-bit, mono WAV of at most 20 seconds"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown clip or sentence, or its test or lesson was taken down"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED with details.retryAfterSeconds"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description =
                        "SPEECH_OFF: scoring is turned off, or used up for this month. SPEECH_BUSY: try again")
    })
    public ApiResponse<SentenceShadowingResponse> shadowing(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID clipId,
            @Parameter(description = "First is 0") @PathVariable int index,
            @Parameter(hidden = true) InputStream recording)
            throws IOException {
        return ApiResponse.ok(listening.shadowing(actor.id(), clipId, index, recording));
    }
}
