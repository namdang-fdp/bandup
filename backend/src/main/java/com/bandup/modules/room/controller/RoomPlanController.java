package com.bandup.modules.room.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.room.dto.request.SavePlanRequest;
import com.bandup.modules.room.dto.request.ShareScoreRequest;
import com.bandup.modules.room.dto.response.PlanScoreResponse;
import com.bandup.modules.room.dto.response.StudyPlanResponse;
import com.bandup.modules.room.service.PlanService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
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
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(
        path = ApiConfiguration.V1 + "/rooms/{roomId}/plans",
        version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated() and @roomSwitchPolicy.open(principal.id())")
@Tag(
        name = "Room plans",
        description = "Times a room studies together, reminders, and the scores of a shared test")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "403",
        description =
                "Rooms are switched off, only the host may do it, or a write with a wrong Origin or CSRF token")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "404",
        description = "The reader is no member, or the plan is unknown")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomPlanController {
    PlanService plans;

    @GetMapping
    @Operation(
            summary = "List the plans of a room",
            description = "The next one first. One that does not repeat stays for a week.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Up to 20 plans")
    public ApiResponse<List<StudyPlanResponse>> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId) {
        return ApiResponse.ok(plans.list(actor.id(), roomId));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Plan a study time",
            description = "Only the host. With a test, members can show each other their scores.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "201",
            description = "The plan")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "PLAN_TIME_INVALID, or another field is wrong")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "TOO_MANY_PLANS")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "429",
            description = "Too many changes")
    public ApiResponse<StudyPlanResponse> create(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @Valid @RequestBody SavePlanRequest request) {
        return ApiResponse.ok(plans.create(actor.id(), roomId, request));
    }

    @PutMapping("/{planId}")
    @Operation(
            summary = "Change a plan",
            description = "Only the host. Whoever wanted a reminder gets it at the new time.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The plan")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "PLAN_TIME_INVALID, or another field is wrong")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "429",
            description = "Too many changes")
    public ApiResponse<StudyPlanResponse> update(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID planId,
            @Valid @RequestBody SavePlanRequest request) {
        return ApiResponse.ok(plans.update(actor.id(), roomId, planId, request));
    }

    @DeleteMapping("/{planId}")
    @Operation(summary = "Delete a plan", description = "Only the host. Its scores go with it.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Deleted")
    public ApiResponse<Void> delete(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID planId) {
        plans.delete(actor.id(), roomId, planId);
        return ApiResponse.ok(null);
    }

    @PutMapping("/{planId}/reminder")
    @Operation(
            summary = "Ask for a reminder",
            description = "Ten minutes before the start, every time the plan comes round.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The reader is reminded")
    public ApiResponse<Void> remind(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID planId) {
        plans.remind(actor.id(), roomId, planId, true);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/{planId}/reminder")
    @Operation(summary = "Drop the reminder", description = "Repeating it changes nothing.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The reader is not reminded")
    public ApiResponse<Void> forget(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID planId) {
        plans.remind(actor.id(), roomId, planId, false);
        return ApiResponse.ok(null);
    }

    @GetMapping("/{planId}/scores")
    @Operation(
            summary = "Compare the scores of a plan",
            description =
                    "Only of members who chose to show theirs, the best first. A repeated plan opens a new board each time.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The board that is open now")
    public ApiResponse<List<PlanScoreResponse>> scores(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID planId) {
        return ApiResponse.ok(plans.scores(actor.id(), roomId, planId));
    }

    @PutMapping("/{planId}/score")
    @Operation(
            summary = "Show the own score",
            description =
                    "One submitted attempt at the planned test, no older than an hour before the start. Another one replaces it.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The room sees it")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "ATTEMPT_NOT_PLANNED")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "429",
            description = "Too many changes")
    public ApiResponse<Void> share(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID planId,
            @Valid @RequestBody ShareScoreRequest request) {
        plans.share(actor.id(), roomId, planId, request.attemptId());
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/{planId}/score")
    @Operation(
            summary = "Take the own score back",
            description = "The room no longer sees it. Repeating it changes nothing.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Hidden")
    public ApiResponse<Void> unshare(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID planId) {
        plans.unshare(actor.id(), roomId, planId);
        return ApiResponse.ok(null);
    }
}
