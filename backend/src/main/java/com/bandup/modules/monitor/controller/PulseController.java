package com.bandup.modules.monitor.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.monitor.dto.request.PulseRequest;
import com.bandup.modules.monitor.dto.response.PulseResponse;
import com.bandup.modules.monitor.service.PulseService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/pulse", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(name = "Pulse")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PulseController {
    PulseService pulses;

    @PostMapping
    @Operation(
            summary = "Say that a page is open",
            description =
                    "Every 20 seconds while the tab is visible. The answer says which features are open to this person and whether there is a notice for everybody. Visits of administrators are not counted. Needs Origin and X-XSRF-TOKEN.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "What is open now")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Not the pattern of a page")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "403",
            description = "Missing Origin or X-XSRF-TOKEN")
    public ApiResponse<PulseResponse> pulse(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Valid @RequestBody PulseRequest request) {
        return ApiResponse.ok(
                pulses.pulse(
                        user.id(), request.page(), user.permissions().contains("user:manage")));
    }
}
