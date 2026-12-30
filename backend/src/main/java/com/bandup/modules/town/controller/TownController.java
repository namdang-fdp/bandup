package com.bandup.modules.town.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.town.dto.request.TomTurnRequest;
import com.bandup.modules.town.dto.response.TomTurnResponse;
import com.bandup.modules.town.dto.response.TomVisitResponse;
import com.bandup.modules.town.service.TownService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/town", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(name = "Town", description = "Talk with Tom in the café of the alley. Nothing is scored.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TownController {
    TownService town;

    @GetMapping("/visit")
    @Operation(
            summary = "Can I talk with Tom",
            description =
                    "One visit for each Vietnamese day, of at most 12 lines. The game goes on with written lines when he does not talk.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Whether he talks now, and how many lines are left"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<TomVisitResponse> visit(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(town.visit(actor.id()));
    }

    @PostMapping("/turns")
    @Operation(
            summary = "Say one line to Tom",
            description =
                    "Answers within about 12 seconds. Neither the recording nor the words are stored here. The first line takes the visit of today and gives it back when AI fails. Send the same requestId to repeat a line. At most 15 a minute and 60 a day. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "What was heard and what Tom says"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body, or not exactly one of audio and text"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "TOM_VISIT_USED: no line is left today. TOM_DAY_SPENT: all visits together cost enough today"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED with details.retryAfterSeconds"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description =
                        "TOM_OFF: turned off. TOM_AI_OFF: no AI at the moment. TOM_BUSY: this line got no answer")
    })
    public ApiResponse<TomTurnResponse> turn(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody TomTurnRequest request) {
        return ApiResponse.ok(town.turn(actor.id(), request));
    }
}
