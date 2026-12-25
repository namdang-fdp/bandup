package com.bandup.modules.billing.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.billing.dto.response.MyPlanResponse;
import com.bandup.modules.billing.dto.response.PlanResponse;
import com.bandup.modules.billing.service.FreeAiService;
import com.bandup.modules.billing.service.SubscriptionService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.annotation.CurrentSecurityContext;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/billing", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(name = "Billing", description = "Plans, AI quotas and payments of the caller")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class BillingController {
    SubscriptionService subscriptions;
    FreeAiService freeAi;

    @GetMapping("/plans")
    @PreAuthorize("permitAll()")
    @Operation(
            summary = "List plans on sale",
            description =
                    "Public. Cheapest first. Empty while nothing is on sale, except for billing:manage, which sees every monthly plan.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Plans and their monthly quotas"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "The session cookie is not valid")
    })
    public ApiResponse<List<PlanResponse>> plans(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(
                subscriptions.plans(
                        actor != null && actor.permissions().contains("billing:manage")));
    }

    @GetMapping("/me")
    @Operation(
            summary = "Read my plan",
            description = "The plan, when it ends, and what is left of every AI feature in it.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The current plan; FREE when nothing was bought"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<MyPlanResponse> mine(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(subscriptions.mine(actor.id()));
    }

    @PostMapping("/free-ai")
    @Operation(
            summary = "Claim the free AI uses",
            description =
                    "Once per user and per linked Google account. Repeating it changes nothing. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The current plan"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "GOOGLE_REQUIRED or FREE_AI_TAKEN"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "Authentication unavailable")
    })
    public ApiResponse<MyPlanResponse> claimFreeAi(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Parameter(hidden = true)
                    @CurrentSecurityContext(expression = "authentication.credentials")
                    String session) {
        return ApiResponse.ok(freeAi.claim(actor.id(), session));
    }
}
