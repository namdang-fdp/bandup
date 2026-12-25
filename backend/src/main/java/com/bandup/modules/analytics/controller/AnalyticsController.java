package com.bandup.modules.analytics.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.analytics.dto.request.ConfirmConfidenceRequest;
import com.bandup.modules.analytics.dto.request.ReadProgressRequest;
import com.bandup.modules.analytics.dto.request.RecordEventsRequest;
import com.bandup.modules.analytics.dto.request.ReportScoresRequest;
import com.bandup.modules.analytics.dto.response.AttemptAnalysisResponse;
import com.bandup.modules.analytics.dto.response.ProgressResponse;
import com.bandup.modules.analytics.service.AnalysisService;
import com.bandup.modules.analytics.service.ProgressService;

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
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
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
@RequestMapping(path = ApiConfiguration.V1 + "/analytics", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(name = "Analytics", description = "How learners work and progress. They see their own only.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AnalyticsController {
    AnalysisService analyses;
    ProgressService progress;

    @PostMapping("/events")
    @Operation(
            summary = "Report what happened in my attempt",
            description =
                    "Saves all of them or none; an id that is known already is skipped. Works after submitting too. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Stored; there is no data"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description =
                        "Invalid body, a question of another attempt, or too much text at once"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown attempt, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TOO_MANY_EVENTS"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Reported too often")
    })
    public ApiResponse<Void> record(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody RecordEventsRequest request) {
        analyses.record(actor.id(), request);
        return ApiResponse.ok(null);
    }

    @GetMapping("/attempts/{attemptId}")
    @Operation(
            summary = "Read how sure I was",
            description =
                    "A guess for every answer of a submitted attempt. PENDING until it is computed, a moment after submitting.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The guesses, or PENDING"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown attempt, or not yours")
    })
    public ApiResponse<AttemptAnalysisResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID attemptId) {
        return ApiResponse.ok(analyses.get(actor.id(), attemptId));
    }

    @PutMapping("/attempts/{attemptId}/confirmation")
    @Operation(
            summary = "Correct the guesses",
            description =
                    "Send every answer that was shown. Others keep their guess. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The guesses with my word on top"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body, or a question of another attempt"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown attempt, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "ANALYSIS_NOT_READY")
    })
    public ApiResponse<AttemptAnalysisResponse> confirm(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID attemptId,
            @Valid @RequestBody ConfirmConfidenceRequest request) {
        return ApiResponse.ok(analyses.confirm(actor.id(), attemptId, request));
    }

    @GetMapping("/progress")
    @Operation(
            summary = "Read my progress",
            description =
                    "Scores, weak part, readiness and starting point of each skill for one exam.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "My progress"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Unknown exam, or a target it does not have"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<ProgressResponse> progress(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @ModelAttribute @ParameterObject ReadProgressRequest request) {
        return ApiResponse.ok(progress.get(actor.id(), request));
    }

    @PostMapping("/reported-scores")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Report the scores of an earlier exam",
            description =
                    "They become my starting point and replace what I reported for this exam before. Send any of the four skills. At most 10 a minute and 50 a day. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "Stored; there is no data"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description =
                        "A score this exam does not give, a skill twice, or a date in the future or more than two years ago"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Reported too often")
    })
    public ApiResponse<Void> report(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody ReportScoresRequest request) {
        progress.report(actor.id(), request);
        return ApiResponse.ok(null);
    }
}
