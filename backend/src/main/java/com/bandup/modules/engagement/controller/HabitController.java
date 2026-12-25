package com.bandup.modules.engagement.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.engagement.dto.request.UpdateHabitRequest;
import com.bandup.modules.engagement.dto.response.HabitResponse;
import com.bandup.modules.engagement.service.HabitService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1, version = ApiConfiguration.VERSION)
@Tag(name = "Habit", description = "The signed-in learner's daily goal, streak and reminders")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class HabitController {
    HabitService habits;

    @GetMapping("/habit")
    @PreAuthorize("isAuthenticated()")
    @Operation(
            summary = "Read own study habit",
            description =
                    "Today, the streak, this week and the settings. What was just studied may take a moment to show.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Current habit"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<HabitResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user) {
        return ApiResponse.ok(habits.get(user.id()));
    }

    @PutMapping("/habit/settings")
    @PreAuthorize("isAuthenticated()")
    @Operation(
            summary = "Change own goal and reminders",
            description =
                    "The goal counts from today; earlier days keep theirs. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Saved habit"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "A goal or a time that is not offered"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token")
    })
    public ApiResponse<HabitResponse> update(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Valid @RequestBody UpdateHabitRequest request) {
        return ApiResponse.ok(habits.update(user.id(), request));
    }

    @PostMapping("/reminders/unsubscribe")
    @PreAuthorize("permitAll()")
    @Operation(
            summary = "Turn reminders off from a mail",
            description =
                    "No session, Origin or CSRF token: mail programs call it too. The token from the mail can do nothing else. The answer is the same for an unknown token.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Off, if the token belongs to anyone"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Too many requests from one address")
    })
    public ApiResponse<Void> unsubscribe(@RequestParam String token) {
        habits.unsubscribe(token);
        return ApiResponse.ok(null);
    }
}
