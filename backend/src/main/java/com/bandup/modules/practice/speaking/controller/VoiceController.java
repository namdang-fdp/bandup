package com.bandup.modules.practice.speaking.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.practice.speaking.dto.response.VoiceResponse;
import com.bandup.modules.practice.speaking.dto.response.VoiceSampleResponse;
import com.bandup.modules.practice.speaking.service.VoiceService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/speaking/voices", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(name = "Speaking voices", description = "The voices of the examiner, from Azure Speech")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class VoiceController {
    VoiceService voices;

    @GetMapping
    @Operation(
            summary = "List the voices",
            description = "Every standard English voice of Azure. When Azure is away, a few.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The voices"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<List<VoiceResponse>> list() {
        return ApiResponse.ok(voices.list());
    }

    @GetMapping("/{voice}/sample")
    @Operation(
            summary = "Hear a voice",
            description =
                    "The first request for a voice takes a few seconds. Everybody gets the same file afterwards.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "A link to the sample"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No such voice"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "SPEAKING_UNAVAILABLE or STORAGE_UNAVAILABLE")
    })
    public ApiResponse<VoiceSampleResponse> sample(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable String voice) {
        return ApiResponse.ok(voices.sample(actor.id(), voice));
    }
}
