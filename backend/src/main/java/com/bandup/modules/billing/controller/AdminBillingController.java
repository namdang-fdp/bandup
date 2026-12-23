package com.bandup.modules.billing.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.billing.dto.request.GrantPlanRequest;
import com.bandup.modules.billing.dto.response.MyPlanResponse;
import com.bandup.modules.billing.service.SubscriptionService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/admin/billing", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('billing:manage')")
@Tag(
        name = "Admin billing",
        description =
                "Needs billing:manage: the ADMIN role with MFA and a sign-in under 12 hours old")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AdminBillingController {
    SubscriptionService subscriptions;

    @GetMapping("/users/{userId}")
    @Operation(
            summary = "Read a user's plan",
            description = "What the user sees. An unknown id looks like a user without a plan.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Plan and AI quotas"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<MyPlanResponse> user(@PathVariable UUID userId) {
        return ApiResponse.ok(subscriptions.mine(userId));
    }

    @PutMapping("/users/{userId}/plan")
    @Operation(
            summary = "Grant a plan",
            description =
                    "Replaces the current plan at once. The user id is not checked. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The plan the user has now"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Unknown plan, or an end date that does not fit it"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<MyPlanResponse> grant(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID userId,
            @Valid @RequestBody GrantPlanRequest request) {
        return ApiResponse.ok(subscriptions.grant(actor.id(), userId, request));
    }

    @DeleteMapping("/users/{userId}/plan")
    @Operation(
            summary = "Take a plan away",
            description =
                    "Back to FREE at once, bought plans included. Repeating it changes nothing. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The free plan"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<MyPlanResponse> revoke(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID userId) {
        return ApiResponse.ok(subscriptions.revoke(actor.id(), userId));
    }
}
