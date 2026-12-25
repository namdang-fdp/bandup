package com.bandup.modules.billing.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.billing.dto.request.CreateOrderRequest;
import com.bandup.modules.billing.dto.response.OrderPreviewResponse;
import com.bandup.modules.billing.dto.response.OrderResponse;
import com.bandup.modules.billing.service.OrderService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/billing/orders", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(name = "Billing")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class OrderController {
    OrderService orders;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Buy one month of a plan",
            description =
                    "Open checkoutUrl to pay within 15 minutes, then read the order until it is PAID. Asking again returns the same open order. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "An order to pay"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "PLAN_NOT_FOR_SALE, PLAN_NOT_NEEDED or PLAN_DOWNGRADE"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Too many new orders"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "PAYMENT_UNAVAILABLE")
    })
    public ApiResponse<OrderResponse> create(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody CreateOrderRequest request) {
        return ApiResponse.ok(orders.create(actor.id(), request.planCode(), unlisted(actor)));
    }

    @GetMapping
    @Operation(
            summary = "List my orders",
            description = "Newest first. meta holds page, size, total.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of orders"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid page or size"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<List<OrderResponse>> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Parameter(description = "First page is 0")
                    @RequestParam(defaultValue = "0")
                    @Min(0)
                    @Max(100_000)
                    int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        var found = orders.list(actor.id(), page, size);
        return ApiResponse.ok(
                found.getContent(), new PageResponse(page, size, found.getTotalElements()));
    }

    @GetMapping("/preview")
    @Operation(
            summary = "Preview an order",
            description =
                    "What paying now would do: the new end, the days kept and the unused AI uses that would be gone. Changes nothing.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The effect of the order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "PLAN_NOT_FOR_SALE, PLAN_NOT_NEEDED or PLAN_DOWNGRADE"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "PAYMENT_UNAVAILABLE")
    })
    public ApiResponse<OrderPreviewResponse> preview(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @RequestParam @NotBlank String planCode) {
        return ApiResponse.ok(orders.preview(actor.id(), planCode, unlisted(actor)));
    }

    @PostMapping("/{orderId}/check")
    @Operation(
            summary = "Ask payOS about my order now",
            description =
                    "For the return from payOS: an order that was cancelled or paid shows it at once. When payOS does not answer the order comes back unchanged. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown order, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Too many checks")
    })
    public ApiResponse<OrderResponse> check(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID orderId) {
        return ApiResponse.ok(orders.check(actor.id(), orderId));
    }

    /** An administrator tries the payment before plans go on sale. */
    private static boolean unlisted(Principal actor) {
        return actor.permissions().contains("billing:manage");
    }

    @GetMapping("/{orderId}")
    @Operation(
            summary = "Read my order",
            description =
                    "The only place that says whether an order was paid. Do not trust the parameters payOS adds to the return address.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown order, or not yours")
    })
    public ApiResponse<OrderResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID orderId) {
        return ApiResponse.ok(orders.get(actor.id(), orderId));
    }
}
