package com.bandup.modules.practice.speaking.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.practice.speaking.dto.request.JoinQueueRequest;
import com.bandup.modules.practice.speaking.dto.request.ListSpeakingRequest;
import com.bandup.modules.practice.speaking.dto.request.StartSpeakingRequest;
import com.bandup.modules.practice.speaking.dto.response.RoomTicketResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingQueueResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingSessionResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingSummaryResponse;
import com.bandup.modules.practice.speaking.service.SpeakingService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.annotation.CurrentSecurityContext;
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
@RequestMapping(
        path = ApiConfiguration.V1 + "/speaking/sessions",
        version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(
        name = "Speaking room",
        description =
                "Sessions with the AI examiner. The room itself is the WebSocket /ws/speaking of ai-service. Scores are estimates.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingController {
    SpeakingService speaking;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Open a session",
            description =
                    "Holds one AI_SPEAKING_LIVE use, or the one AI_SPEAKING_TRIAL of plans without it, which covers a single part. The use comes back when nothing was said or the room failed. A session that was never entered is closed. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The session, not yet live"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Malformed body"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown test or examiner"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "TEST_NOT_OPEN, NO_SPEAKING_PART, TRIAL_ONE_PART, SPEAKING_RUNNING, EXAMINER_NOT_READY, QUOTA_EXCEEDED, FREE_AI_NOT_CLAIMED or FREE_AI_SOLD_OUT"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "SPEAKING_UNAVAILABLE")
    })
    public ApiResponse<SpeakingSessionResponse> start(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody StartSpeakingRequest request) {
        return ApiResponse.ok(speaking.start(actor.id(), request));
    }

    @GetMapping
    @Operation(
            summary = "List my sessions",
            description =
                    "Newest first, without those of mock exams. meta holds page, size, total.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid page or size"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<List<SpeakingSummaryResponse>> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @ModelAttribute @ParameterObject ListSpeakingRequest request) {
        var found = speaking.list(actor.id(), request);
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }

    @GetMapping("/{sessionId}")
    @Operation(
            summary = "Read a session",
            description =
                    "What was asked and said, with the scores once the grading has SUCCEEDED. Read it again while the session is LIVE, or the grading or its answers QUEUED.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The session"),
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
    public ApiResponse<SpeakingSessionResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID sessionId) {
        return ApiResponse.ok(speaking.get(actor.id(), sessionId));
    }

    @PostMapping("/{sessionId}/queue")
    @Operation(
            summary = "Ask for a place in the room",
            description =
                    "CALLED at once when a place is free and nobody waits. Otherwise WAITING, and the learner is told over the WebSocket /socket. Again keeps the turn, and usePass adds a fast pass. The pass comes back unless the learner gets into the room. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "My turn"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown, or not mine"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "SESSION_OVER, SPEAKING_RUNNING or QUOTA_EXCEEDED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "SPEAKING_UNAVAILABLE")
    })
    public ApiResponse<SpeakingQueueResponse> queue(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID sessionId,
            @Valid @RequestBody JoinQueueRequest request) {
        return ApiResponse.ok(speaking.queue(actor.id(), sessionId, request.usePass()));
    }

    @PostMapping("/{sessionId}/ticket")
    @Operation(
            summary = "Get a ticket for the room",
            description =
                    "Works once, for 30 seconds. Only for a learner the queue has called. Coming back after a lost connection needs a new one. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The ticket"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown, or not mine"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "SESSION_OVER or NOT_YOUR_TURN"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "AUTH_UNAVAILABLE")
    })
    public ApiResponse<RoomTicketResponse> ticket(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Parameter(hidden = true)
                    @CurrentSecurityContext(expression = "authentication.credentials")
                    String login,
            @PathVariable UUID sessionId) {
        return ApiResponse.ok(speaking.ticket(actor.id(), sessionId, login));
    }

    @PostMapping("/{sessionId}/cancel")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            summary = "Give up a session before it begins",
            description =
                    "Leaves the queue, and gives the use and the fast pass back. Changes nothing once the room was entered. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "204",
                description = "Closed, or it had already begun"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown, or not mine")
    })
    public void cancel(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID sessionId) {
        speaking.cancel(actor.id(), sessionId);
    }

    @PostMapping("/{sessionId}/grading")
    @Operation(
            summary = "Grade a session again",
            description =
                    "Only after the grading or its answers FAILED, and free. The score of a graded session stays. Otherwise it answers with the session as it is. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown, or not mine"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "NOTHING_TO_GRADE"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "SPEAKING_UNAVAILABLE")
    })
    public ApiResponse<SpeakingSessionResponse> grade(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID sessionId) {
        return ApiResponse.ok(speaking.grade(actor.id(), sessionId));
    }

    @DeleteMapping("/{sessionId}/recordings")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            summary = "Delete the recordings of a session",
            description =
                    "Those of questions said again too. The words and the scores stay. Recordings are deleted after 30 days in any case. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "204",
                description = "Deleted"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown, or not mine"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "SPEAKING_RUNNING"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public void deleteRecordings(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID sessionId) {
        speaking.deleteRecordings(actor.id(), sessionId);
    }
}
