package com.bandup.modules.billing.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.billing.dto.request.GiveUsesRequest;
import com.bandup.modules.billing.dto.request.GrantPlanRequest;
import com.bandup.modules.billing.dto.request.ListOrdersRequest;
import com.bandup.modules.billing.dto.response.AdminOrderResponse;
import com.bandup.modules.billing.dto.response.GivenUsesResponse;
import com.bandup.modules.billing.dto.response.MoneyResponse;
import com.bandup.modules.billing.dto.response.MyPlanResponse;
import com.bandup.modules.billing.dto.response.RefundCheckResponse;
import com.bandup.modules.billing.dto.response.UserPlanResponse;
import com.bandup.modules.billing.service.BonusService;
import com.bandup.modules.billing.service.OrderService;
import com.bandup.modules.billing.service.SubscriptionService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;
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
    OrderService orders;
    BonusService bonuses;

    @GetMapping("/orders")
    @Operation(
            summary = "List orders of all users",
            description = "Newest first. meta holds page, size, total.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of orders"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid status, page or size"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<List<AdminOrderResponse>> orders(
            @Valid @ModelAttribute @ParameterObject ListOrdersRequest request) {
        var found =
                orders.listAll(
                        request.status(), request.orderCode(), request.page(), request.size());
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }

    @PostMapping("/orders/{orderId}/refund")
    @Operation(
            summary = "Record a refund",
            description =
                    "Sends no money: transfer it by hand first. Takes the bought time off the plan; a lifetime plan stays. Repeating it changes nothing. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The refunded order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "ORDER_NOT_PAID")
    })
    public ApiResponse<AdminOrderResponse> refund(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID orderId) {
        return ApiResponse.ok(orders.refund(actor.id(), orderId));
    }

    @GetMapping("/orders/{orderId}/refund-check")
    @Operation(
            summary = "Check an order against the refund policy",
            description = "Only advice: a refund outside the policy can still be recorded.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Days and AI uses since the payment"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "ORDER_NOT_PAID")
    })
    public ApiResponse<RefundCheckResponse> refundCheck(@PathVariable UUID orderId) {
        return ApiResponse.ok(orders.refundCheck(orderId));
    }

    @GetMapping("/plans")
    @Operation(
            summary = "Read the plans of several users",
            description = "For a list of users. An unknown id looks like a user without a plan.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One plan per user"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "No id, or more than 100"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<List<UserPlanResponse>> plans(
            @RequestParam @Size(min = 1, max = 100) Set<UUID> userIds) {
        return ApiResponse.ok(subscriptions.plansOf(userIds));
    }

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

    @GetMapping("/money")
    @Operation(
            summary = "Read what came in and went back",
            description =
                    "One row per Vietnamese day, both ends included, at most 401. Also how many people have each plan now.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Days, plans and orders with a problem"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid or too long a time"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<MoneyResponse> money(
            @RequestParam LocalDate from, @RequestParam LocalDate to) {
        return ApiResponse.ok(orders.money(from, to));
    }

    @PostMapping("/orders/{orderId}/check")
    @Operation(
            summary = "Ask payOS about an order again",
            description =
                    "Brings an unpaid order in line with the answer. Never makes or changes an order at payOS. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The order as it is now"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "PAYMENT_UNAVAILABLE"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<AdminOrderResponse> recheck(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID orderId) {
        return ApiResponse.ok(orders.recheck(actor.id(), orderId));
    }

    @GetMapping("/users/{userId}/uses")
    @Operation(
            summary = "List the uses given to a user",
            description = "Newest first, those used up or ended included.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The gifts"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<List<GivenUsesResponse>> uses(@PathVariable UUID userId) {
        return ApiResponse.ok(bonuses.of(userId));
    }

    @PostMapping("/users/{userId}/uses")
    @Operation(
            summary = "Give uses on top of the plan",
            description =
                    "Taken once the plan has none left, or does not have the feature. The user id is not checked. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The gifts"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Unknown feature, a number outside 1 to 1000, or an end in the past"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<List<GivenUsesResponse>> give(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID userId,
            @Valid @RequestBody GiveUsesRequest request) {
        return ApiResponse.ok(bonuses.give(actor.id(), userId, request));
    }

    @DeleteMapping("/users/{userId}/uses/{bonusId}")
    @Operation(
            summary = "Take back what is not used yet",
            description = "A running request keeps its use. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The gifts"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown gift"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<List<GivenUsesResponse>> withdraw(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID userId,
            @PathVariable UUID bonusId) {
        return ApiResponse.ok(bonuses.withdraw(actor.id(), userId, bonusId));
    }
}
