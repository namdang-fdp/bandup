package com.bandup.modules.practice.speaking.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.practice.speaking.dto.request.SendTryRequest;
import com.bandup.modules.practice.speaking.dto.response.BetterVoiceResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingTriesResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingTryUploadResponse;
import com.bandup.modules.practice.speaking.service.SpeakingAnswerService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(
        path = ApiConfiguration.V1 + "/speaking/sessions/{sessionId}",
        version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(name = "Speaking room")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingAnswerController {
    SpeakingAnswerService answers;

    @GetMapping("/tries")
    @Operation(
            summary = "List what I said again",
            description = "Read it again while one is QUEUED.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Every try of the session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown, or not mine"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<SpeakingTriesResponse> tries(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID sessionId) {
        return ApiResponse.ok(answers.tries(actor.id(), sessionId));
    }

    @PostMapping("/answers/{turn}/tries/upload")
    @Operation(
            summary = "Get a form to upload one more try",
            description =
                    "Asked before the learner speaks. A question of a graded session can be said again three times, for free. WAV up to 8 MB, and no longer than answerSeconds. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The form"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown, or not mine"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "NOT_GRADED or NO_TRIES_LEFT"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "SPEAKING_UNAVAILABLE or STORAGE_UNAVAILABLE")
    })
    public ApiResponse<SpeakingTryUploadResponse> upload(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID sessionId,
            @PathVariable int turn) {
        return ApiResponse.ok(answers.upload(actor.id(), sessionId, turn));
    }

    @PostMapping("/answers/{turn}/tries")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Send one more try",
            description =
                    "It is heard and compared with the first answer in the background, and changes no score. Sending an upload twice, or while another try waits, answers with the try there is. One that FAILED does not count. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The try"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Malformed body, or not such a file"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "The upload of somebody else"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown, or not mine"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "NOT_GRADED or NO_TRIES_LEFT"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "SPEAKING_UNAVAILABLE or STORAGE_UNAVAILABLE")
    })
    public ApiResponse<SpeakingTriesResponse.Try> send(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID sessionId,
            @PathVariable int turn,
            @Valid @RequestBody SendTryRequest request) {
        return ApiResponse.ok(answers.send(actor.id(), sessionId, turn, request.uploadKey()));
    }

    @PostMapping("/answers/{turn}/voice")
    @Operation(
            summary = "Hear the better version",
            description =
                    "Made the first time somebody asks, which takes some seconds, and kept. Only when readAloud is true. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "A link to the file"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown, not mine, or without a better version"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "NOT_GRADED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "SPEAKING_UNAVAILABLE or STORAGE_UNAVAILABLE")
    })
    public ApiResponse<BetterVoiceResponse> voice(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID sessionId,
            @PathVariable int turn) {
        return ApiResponse.ok(answers.betterVoice(actor.id(), sessionId, turn));
    }
}
