package com.bandup.modules.room.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.room.dto.request.TimerActionRequest;
import com.bandup.modules.room.dto.request.TimerSettingsRequest;
import com.bandup.modules.room.dto.response.TimerResponse;
import com.bandup.modules.room.service.TimerService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(
        path = ApiConfiguration.V1 + "/rooms/{roomId}/timer",
        version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated() and @roomSwitchPolicy.open(principal.id())")
@Tag(name = "Room clock", description = "The Pomodoro a study room shares")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "403",
        description =
                "Rooms are switched off, NOT_HOST, or a write with a wrong Origin or CSRF token")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "404",
        description = "The reader is not in this room")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomTimerController {
    TimerService timers;

    @GetMapping
    @Operation(
            summary = "Read the clock",
            description =
                    "The page counts on from these moments by itself. A phase that ended meanwhile is already left behind.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The clock now")
    public ApiResponse<TimerResponse> get(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId) {
        return ApiResponse.ok(timers.get(actor.id(), roomId));
    }

    @PostMapping
    @Operation(
            summary = "Press a button",
            description =
                    "For the host, and for everybody when guestsControl is on. A button that does not fit the state changes nothing.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The clock after it")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "TIMER_MOVED: somebody else was faster, load the clock again")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "429",
            description = "Too many presses")
    public ApiResponse<TimerResponse> act(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @Valid @RequestBody TimerActionRequest request) {
        return ApiResponse.ok(timers.act(actor.id(), roomId, request));
    }

    @PutMapping
    @Operation(
            summary = "Change the lengths",
            description = "They apply from the next phase on. Only the host changes guestsControl.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The clock after it")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "A length outside its range")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "TIMER_RUNNING: the mode only changes while the clock is stopped")
    public ApiResponse<TimerResponse> configure(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @Valid @RequestBody TimerSettingsRequest request) {
        return ApiResponse.ok(timers.configure(actor.id(), roomId, request));
    }
}
