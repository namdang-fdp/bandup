package com.bandup.modules.content.generation.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.content.catalog.dto.response.TestSampleResponse;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.generation.dto.request.ListSamplesRequest;
import com.bandup.modules.content.generation.dto.request.StartGenerationRequest;
import com.bandup.modules.content.generation.dto.response.GenerationEstimateResponse;
import com.bandup.modules.content.generation.dto.response.GenerationOverviewResponse;
import com.bandup.modules.content.generation.dto.response.GenerationResponse;
import com.bandup.modules.content.generation.service.TestGenerationService;
import com.bandup.modules.content.importing.dto.response.TestSourceResponse;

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
@RequestMapping(path = ApiConfiguration.V1 + "/my", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('content:review')")
@Tag(
        name = "Test generation",
        description =
                "Have AI write one part of an exam as a draft of yours. Works in the background, ten times a day, without limit for administrators. Needs content:review.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestGenerationController {
    TestGenerationService generations;

    @GetMapping("/test-generations")
    @Operation(
            summary = "Your generations",
            description = "Uses left today, and the one that runs or failed last.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Uses and generation"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<GenerationOverviewResponse> overview(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(generations.overview(actor.id(), TestDraftService.limited(actor)));
    }

    @GetMapping("/test-generations/samples")
    @Operation(
            summary = "Find samples",
            description = "Published tests that have this part, newest first, at most 20.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Tests"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid parameter"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<List<TestSampleResponse>> samples(
            @Valid @ParameterObject ListSamplesRequest request) {
        return ApiResponse.ok(generations.samples(request));
    }

    @PostMapping("/test-generations/estimate")
    @Operation(
            summary = "Estimate the cost",
            description =
                    "From the prices in the ledger, before anything is paid for. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "USD"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid field or unknown part"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "A sample is gone or does not have this part"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "AI_WORK_UNAVAILABLE")
    })
    public ApiResponse<GenerationEstimateResponse> estimate(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody StartGenerationRequest request) {
        return ApiResponse.ok(generations.estimate(actor.id(), request));
    }

    @PostMapping("/test-generations")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            summary = "Write a part with AI",
            description =
                    "Takes one use of the day, also when it fails later. Forgets your last failed generation. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "202",
                description = "The generation, which runs in the background"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid field or unknown part"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "A sample is gone or does not have this part"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "GENERATIONS_USED_UP, AI_WORK_RUNNING, AI_BUDGET_SPENT or TOO_MANY_DRAFTS"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "AI_WORK_UNAVAILABLE")
    })
    public ApiResponse<GenerationResponse> start(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody StartGenerationRequest request) {
        return ApiResponse.ok(
                generations.start(actor.id(), TestDraftService.limited(actor), request));
    }

    @GetMapping("/test-generations/{generationId}")
    @Operation(
            summary = "Read one generation",
            description = "Ask again until it is done or failed.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The generation"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown generation, or not yours")
    })
    public ApiResponse<GenerationResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID generationId) {
        return ApiResponse.ok(generations.get(actor.id(), generationId));
    }

    @PostMapping("/test-generations/{generationId}/retry")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            summary = "Try a failed generation again",
            description =
                    "Goes on with what is already done, and takes one use of the day. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "202",
                description = "The generation"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown generation, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "GENERATION_NOT_FAILED, GENERATIONS_USED_UP, AI_WORK_RUNNING, AI_BUDGET_SPENT or TOO_MANY_DRAFTS"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "AI_WORK_UNAVAILABLE")
    })
    public ApiResponse<GenerationResponse> retry(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID generationId) {
        return ApiResponse.ok(
                generations.retry(actor.id(), TestDraftService.limited(actor), generationId));
    }

    @DeleteMapping("/test-generations/{generationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            summary = "Forget a failed generation",
            description = "Its use of the day does not come back. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "204",
                description = "Gone"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown generation, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "GENERATION_NOT_FAILED")
    })
    public void delete(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID generationId) {
        generations.delete(actor.id(), generationId);
    }

    @GetMapping("/tests/{testId}/generation-check")
    @Operation(
            summary = "Places to check in your generated test",
            description =
                    "Where solving it again did not agree. Same form as the source of an imported test, without files. Empty once the test is published.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Places to check"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown test, or not yours")
    })
    public ApiResponse<TestSourceResponse> check(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId) {
        return ApiResponse.ok(generations.check(actor.id(), testId));
    }
}
