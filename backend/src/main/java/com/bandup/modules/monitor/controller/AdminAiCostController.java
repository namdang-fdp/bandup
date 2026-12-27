package com.bandup.modules.monitor.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.modules.monitor.dto.request.DaysRequest;
import com.bandup.modules.monitor.dto.response.AiUsageResponse;
import com.bandup.modules.monitor.dto.response.AiUserResponse;
import com.bandup.modules.monitor.dto.response.FreeTierResponse;
import com.bandup.modules.monitor.service.AiCostService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/admin/ai", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('billing:manage')")
@Tag(name = "Admin AI costs")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "403",
        description = "Missing permission")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AdminAiCostController {
    AiCostService costs;

    @GetMapping("/usage")
    @Operation(
            summary = "What AI cost by day and by feature",
            description = "At most 184 days. userId keeps one person.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "One row per day, feature and model")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Invalid or too long window")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "503",
            description = "AI_COSTS_UNAVAILABLE")
    public ApiResponse<List<AiUsageResponse>> usage(
            @ParameterObject @ModelAttribute @Valid DaysRequest days,
            @RequestParam(required = false) UUID userId) {
        return ApiResponse.ok(costs.usage(days.from(), days.to(), userId));
    }

    @GetMapping("/users")
    @Operation(summary = "Who used AI the most", description = "At most 184 days.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "At most ten, the most expensive first")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Invalid or too long window")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "503",
            description = "AI_COSTS_UNAVAILABLE")
    public ApiResponse<List<AiUserResponse>> users(
            @ParameterObject @ModelAttribute @Valid DaysRequest days) {
        return ApiResponse.ok(costs.users(days.from(), days.to()));
    }

    @GetMapping("/free-tier")
    @Operation(
            summary = "What is left of the free parts",
            description = "Calls by month of UTC, speech by month of Vietnam.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "This month")
    public ApiResponse<FreeTierResponse> freeTier() {
        return ApiResponse.ok(costs.freeTier());
    }
}
