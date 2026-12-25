package com.bandup.modules.engagement.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.engagement.dto.response.LeagueResponse;
import com.bandup.modules.engagement.service.LeagueService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

/** The learner always comes from the session. */
@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/league", version = ApiConfiguration.VERSION)
@Tag(name = "League", description = "This week's XP of the learner's group and friends")
@PreAuthorize("isAuthenticated()")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class LeagueController {
    LeagueService league;

    @GetMapping
    @Operation(
            summary = "Read the own group and friends of this week",
            description =
                    "Only visible learners are shown, and only to visible learners. There is no way to read another group.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The two boards"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<LeagueResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(league.get(actor.id(), Instant.now()));
    }

    @PutMapping("/membership")
    @Operation(
            summary = "Take part in the league",
            description =
                    "Every week from now on, until the learner leaves or studies nothing for a whole week. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Taking part, also when they already did"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "The own page is hidden")
    })
    public ApiResponse<LeagueResponse> join(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(league.join(actor.id(), Instant.now()));
    }

    @DeleteMapping("/membership")
    @Operation(
            summary = "Leave the league",
            description =
                    "At once. The division is kept for coming back. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Not taking part"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token")
    })
    public ApiResponse<LeagueResponse> leave(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(league.leave(actor.id(), Instant.now()));
    }
}
