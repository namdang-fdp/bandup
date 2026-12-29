package com.bandup.modules.practice.attempt.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.practice.attempt.dto.request.FlagTestRequest;
import com.bandup.modules.practice.attempt.dto.request.ListAttemptsRequest;
import com.bandup.modules.practice.attempt.dto.request.SaveAnswersRequest;
import com.bandup.modules.practice.attempt.dto.request.StartAttemptRequest;
import com.bandup.modules.practice.attempt.dto.response.AttemptFlagResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptPaperResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptPartResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptResultResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptSummaryResponse;
import com.bandup.modules.practice.attempt.service.AttemptService;
import com.bandup.modules.practice.scoring.dto.response.GradingResponse;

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

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/attempts", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(name = "Attempts", description = "Take a published test. Learners see their own only.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AttemptController {
    AttemptService attempts;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Start an attempt",
            description =
                    "Takes the chosen parts of a published test. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The new attempt, with an empty answer for every question"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body, or a part of another test"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown or unpublished test"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TEST_NOT_OPEN or SPEAKING_NOT_AVAILABLE"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Started too many attempts")
    })
    public ApiResponse<AttemptResponse> start(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody StartAttemptRequest request) {
        return ApiResponse.ok(attempts.start(actor.id(), request));
    }

    @GetMapping
    @Operation(
            summary = "List my attempts",
            description = "Newest first, open ones included. meta holds page, size, total.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of attempts"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid filter, page or size"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<List<AttemptSummaryResponse>> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @ModelAttribute @ParameterObject ListAttemptsRequest request) {
        var found = attempts.list(actor.id(), request);
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }

    @GetMapping("/parts")
    @Operation(
            summary = "List the parts I have handed in",
            description =
                    "The last time for each part of each open test. A test taken as a mock exam right now is left out.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Parts, newest first"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<List<AttemptPartResponse>> parts(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(attempts.takenParts(actor.id()));
    }

    @GetMapping("/{attemptId}")
    @Operation(
            summary = "Read my attempt",
            description = "State, deadline and saved answers, to carry on where the learner left.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The attempt"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown attempt, or not yours")
    })
    public ApiResponse<AttemptResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID attemptId) {
        return ApiResponse.ok(attempts.get(actor.id(), attemptId));
    }

    @GetMapping("/{attemptId}/paper")
    @Operation(
            summary = "Read the questions of my attempt",
            description =
                    "The chosen parts without answers. Media URLs work for one hour; call again for new ones.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The questions"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown attempt, or not yours")
    })
    public ApiResponse<AttemptPaperResponse> paper(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID attemptId) {
        return ApiResponse.ok(attempts.paper(actor.id(), attemptId));
    }

    @PutMapping("/{attemptId}/answers")
    @Operation(
            summary = "Save answers",
            description =
                    "Replaces the answers that are sent and keeps the others. Saves all of them or none. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The attempt with everything saved so far"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body, or a question outside this attempt"),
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
                description = "ATTEMPT_CLOSED or ATTEMPT_EXPIRED")
    })
    public ApiResponse<AttemptResponse> save(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID attemptId,
            @Valid @RequestBody SaveAnswersRequest request) {
        return ApiResponse.ok(attempts.save(actor.id(), attemptId, request));
    }

    @PostMapping("/{attemptId}/submit")
    @Operation(
            summary = "Submit an attempt",
            description =
                    "Grades listening and reading from the saved answers, also after the deadline. Submitting again returns the same result. Writing waits until the learner asks for it. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Scores, answers, explanations and transcripts"),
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
                description = "ATTEMPT_CLOSED: it was abandoned")
    })
    public ApiResponse<AttemptResultResponse> submit(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID attemptId) {
        return ApiResponse.ok(attempts.submit(actor.id(), attemptId));
    }

    @GetMapping("/{attemptId}/result")
    @Operation(
            summary = "Read the result of my attempt",
            description = "Scores are estimates. A new version of the test never changes them.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Scores, answers, explanations and transcripts"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown attempt, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "ATTEMPT_NOT_SUBMITTED")
    })
    public ApiResponse<AttemptResultResponse> result(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID attemptId) {
        return ApiResponse.ok(attempts.result(actor.id(), attemptId));
    }

    @PostMapping("/{attemptId}/answers/{questionId}/grading")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            summary = "Ask AI to grade one essay",
            description =
                    "Takes one AI_WRITING_GRADING use and answers at once; read the result every few seconds until the status is no longer QUEUED. Asking again returns the same grading, except after FAILED, which gave the use back. At most 10 per minute and 100 per day. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "202",
                description = "The grading, usually QUEUED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description =
                        "FEATURE_LOCKED or FREE_AI_NOT_CLAIMED, or a wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown attempt or question, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "ATTEMPT_NOT_SUBMITTED, WRITING_EMPTY, GRADING_NOT_SUPPORTED, QUOTA_EXCEEDED or FREE_AI_SOLD_OUT"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "GRADING_UNAVAILABLE")
    })
    public ApiResponse<GradingResponse> grade(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID attemptId,
            @PathVariable UUID questionId) {
        return ApiResponse.ok(attempts.requestGrading(actor.id(), attemptId, questionId));
    }

    @PostMapping("/{attemptId}/flags")
    @Operation(
            summary = "Report a mistake in the test",
            description =
                    "About one question of this attempt, or without questionId the whole test. WRONG_ANSWER needs a question and a submitted attempt. Sending an open report again gives the first one back. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The open report"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description =
                        "Unknown reason, too long note, or a question outside of this attempt"),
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
                description = "ATTEMPT_NOT_SUBMITTED: WRONG_ANSWER opens after submitting"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Reported too often")
    })
    public ApiResponse<AttemptFlagResponse> flag(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID attemptId,
            @Valid @RequestBody FlagTestRequest request) {
        return ApiResponse.ok(attempts.flag(actor.id(), attemptId, request));
    }

    @PostMapping("/{attemptId}/abandon")
    @Operation(
            summary = "Give up an attempt",
            description =
                    "It stays in the history, without a score. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Abandoned; data is null"),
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
                description = "ATTEMPT_CLOSED: already submitted or abandoned")
    })
    public ApiResponse<Void> abandon(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID attemptId) {
        attempts.abandon(actor.id(), attemptId);
        return ApiResponse.ok(null);
    }
}
