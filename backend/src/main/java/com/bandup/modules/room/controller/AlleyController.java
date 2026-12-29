package com.bandup.modules.room.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.room.dto.response.AlleyVisitResponse;
import com.bandup.modules.room.service.AlleyService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/alleys", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated() and @roomSwitchPolicy.alley(principal.id())")
@Tag(
        name = "Alley",
        description =
                "Other people in the alley. Its chat, voices and reports are those of a room with the same id.")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "403",
        description = "The alley is switched off, or a write with a wrong Origin or CSRF token")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AlleyController {
    AlleyService alleys;

    @PostMapping("/enter")
    @Operation(
            summary = "Enter an alley",
            description =
                    "One with a friend in it, else the fullest with a place left, else a new one. Never one with somebody a block stands between. Whoever is in one stays there; the page that entered last has the learner, and older ones hear alley-visit.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The alley to listen to")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "429",
            description = "More than 30 times a minute")
    public ApiResponse<AlleyVisitResponse> enter(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(alleys.enter(actor.id()));
    }

    @DeleteMapping("/{alleyId}/visits/{visitId}")
    @Operation(
            summary = "Leave the alley",
            description = "Fine to repeat. Nothing happens when another page has the learner.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Gone")
    public ApiResponse<Void> leave(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID alleyId,
            @PathVariable UUID visitId) {
        alleys.leave(actor.id(), alleyId, visitId);
        return ApiResponse.ok(null);
    }
}
