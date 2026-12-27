package com.bandup.modules.monitor.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.monitor.dto.response.FailedJobResponse;
import com.bandup.modules.monitor.dto.response.SystemResponse;
import com.bandup.modules.monitor.service.SystemService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/admin/system", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('user:manage')")
@Tag(name = "Admin system")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "403",
        description = "Missing permission")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AdminSystemController {
    SystemService system;

    @GetMapping
    @Operation(summary = "How the site is doing", description = "Services are asked every minute.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Services, database and background work")
    public ApiResponse<SystemResponse> get() {
        return ApiResponse.ok(system.get());
    }

    @GetMapping("/jobs")
    @Operation(summary = "Background work that failed for good")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "At most 50, the latest first")
    public ApiResponse<List<FailedJobResponse>> jobs() {
        return ApiResponse.ok(system.failedJobs());
    }

    @PostMapping("/jobs/{jobId}/retry")
    @Operation(summary = "Try failed work again", description = "Needs Origin and X-XSRF-TOKEN.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "What is still failed")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "Not among the failed ones")
    public ApiResponse<List<FailedJobResponse>> retry(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID jobId) {
        return ApiResponse.ok(system.retry(actor.id(), jobId));
    }

    @DeleteMapping("/jobs/{jobId}")
    @Operation(
            summary = "Give failed work up",
            description = "It stays undone. Needs Origin and X-XSRF-TOKEN.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "What is still failed")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "Not among the failed ones")
    public ApiResponse<List<FailedJobResponse>> dismiss(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID jobId) {
        return ApiResponse.ok(system.dismiss(actor.id(), jobId));
    }
}
