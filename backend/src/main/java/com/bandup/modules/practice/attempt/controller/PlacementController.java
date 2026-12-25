package com.bandup.modules.practice.attempt.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.practice.attempt.dto.request.ChoosePaperRequest;
import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;
import com.bandup.modules.practice.attempt.dto.response.PlacementResponse;
import com.bandup.modules.practice.attempt.service.PlacementService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/placement", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(name = "Placement", description = "Short tests that tell learners where they start")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PlacementController {
    PlacementService placement;

    @GetMapping
    @Operation(
            summary = "Read my placement tests",
            description = "One for each skill that has one now. Empty until a reviewer chose any.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "What there is to take, and what was taken"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<PlacementResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(placement.get(actor.id()));
    }

    @PostMapping("/{skill}/attempts")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Start or go on with a placement test",
            description =
                    "Answers with the open attempt if there is one. Take and submit it like any attempt. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The attempt, new or open"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Not listening or reading"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "PLACEMENT_NOT_AVAILABLE or PLACEMENT_TAKEN"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Started too many attempts")
    })
    public ApiResponse<AttemptResponse> start(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Parameter(description = "LISTENING or READING") @PathVariable String skill) {
        return ApiResponse.ok(placement.start(actor.id(), skill));
    }

    @PutMapping("/papers/{skill}")
    @PreAuthorize("hasAuthority('content:publish')")
    @Operation(
            summary = "Choose the placement test of a skill",
            description =
                    "Learners get it from now on; open attempts go on with theirs. Needs content:publish, Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Chosen; data is null"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Not listening or reading"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown or unpublished test"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TEST_NOT_OPEN or PLACEMENT_PAPER_UNFIT")
    })
    public ApiResponse<Void> choose(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Parameter(description = "LISTENING or READING") @PathVariable String skill,
            @Valid @RequestBody ChoosePaperRequest request) {
        placement.choose(actor.id(), skill, request.testId());
        return ApiResponse.ok(null);
    }
}
