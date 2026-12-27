package com.bandup.modules.room.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.room.dto.request.CreateTaskRequest;
import com.bandup.modules.room.dto.request.TimerActionRequest;
import com.bandup.modules.room.dto.request.TimerSettingsRequest;
import com.bandup.modules.room.dto.request.UpdateTaskRequest;
import com.bandup.modules.room.dto.response.StudyResponse;
import com.bandup.modules.room.dto.response.StudyStatsResponse;
import com.bandup.modules.room.dto.response.TaskResponse;
import com.bandup.modules.room.service.StatsService;
import com.bandup.modules.room.service.TaskService;
import com.bandup.modules.room.service.TimerService;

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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/study", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated() and @roomSwitchPolicy.open(principal.id())")
@Tag(name = "Study", description = "Studying alone, minutes of focus and tasks of a day")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "403",
        description = "Rooms are switched off, or a write with a wrong Origin or CSRF token")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "404",
        description = "Not a task of the reader")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class StudyController {
    TimerService timers;
    TaskService tasks;
    StatsService stats;

    @GetMapping
    @Operation(
            summary = "Read how the learner is doing",
            description =
                    "The own clock, the session that runs in a room or alone, and the focus of their day.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The learner now")
    public ApiResponse<StudyResponse> get(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(timers.alone(actor.id()));
    }

    @GetMapping("/stats")
    @Operation(
            summary = "Read what the learner has studied",
            description =
                    "Focus by day and month in their own time zone, with what runs right now.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "30 days, 12 months and the totals")
    public ApiResponse<StudyStatsResponse> stats(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(stats.of(actor.id()));
    }

    @PostMapping("/timer")
    @Operation(
            summary = "Press a button on the own clock",
            description =
                    "Starting it ends a session in a room: nobody studies twice at the same time.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The learner after it")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "TIMER_MOVED: another tab was faster")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "429",
            description = "Too many presses")
    public ApiResponse<StudyResponse> act(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody TimerActionRequest request) {
        return ApiResponse.ok(timers.actAlone(actor.id(), request));
    }

    @PutMapping("/timer")
    @Operation(
            summary = "Change the lengths of the own clock",
            description = "They apply from the next phase on.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The learner after it")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "A length outside its range")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "TIMER_RUNNING: the mode only changes while the clock is stopped")
    public ApiResponse<StudyResponse> configure(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody TimerSettingsRequest request) {
        return ApiResponse.ok(timers.configureAlone(actor.id(), request));
    }

    @GetMapping("/tasks")
    @Operation(summary = "List the tasks of a day", description = "Only the own ones.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Oldest first")
    public ApiResponse<List<TaskResponse>> tasks(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @RequestParam LocalDate day) {
        return ApiResponse.ok(tasks.list(actor.id(), day));
    }

    @PostMapping("/tasks")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Add a task",
            description = "With a roomId the members of that room see it today.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "201",
            description = "The task")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "No title, or a day more than a year away")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "TOO_MANY_TASKS")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "429",
            description = "Too many changes")
    public ApiResponse<TaskResponse> create(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody CreateTaskRequest request) {
        return ApiResponse.ok(tasks.create(actor.id(), request));
    }

    @PutMapping("/tasks/{taskId}")
    @Operation(
            summary = "Change a task",
            description = "Also ticks it off, moves it to another day, or shows it to a room.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The task")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "No title, or a day more than a year away")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "TOO_MANY_TASKS")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "429",
            description = "Too many changes")
    public ApiResponse<TaskResponse> update(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID taskId,
            @Valid @RequestBody UpdateTaskRequest request) {
        return ApiResponse.ok(tasks.update(actor.id(), taskId, request));
    }

    @DeleteMapping("/tasks/{taskId}")
    @Operation(summary = "Delete a task", description = "It is gone for good.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Deleted")
    public ApiResponse<Void> delete(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID taskId) {
        tasks.delete(actor.id(), taskId);
        return ApiResponse.ok(null);
    }
}
