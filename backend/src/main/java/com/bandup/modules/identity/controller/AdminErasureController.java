package com.bandup.modules.identity.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.identity.dto.request.CancelErasureRequest;
import com.bandup.modules.identity.dto.request.EraseAccountRequest;
import com.bandup.modules.identity.dto.response.ErasurePreviewResponse;
import com.bandup.modules.identity.dto.response.ErasureResponse;
import com.bandup.modules.identity.service.AccountErasureService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(
        path = ApiConfiguration.V1 + "/admin/users/{userId}/erasure",
        version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('user:manage')")
@Tag(name = "Admin users")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AdminErasureController {
    AccountErasureService erasures;

    @GetMapping("/preview")
    @Operation(summary = "What deleting an account would delete", description = "Changes nothing.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "What there is of this user"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown or deleted user"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "OWN_ACCOUNT or TARGET_IS_ADMIN")
    })
    public ApiResponse<ErasurePreviewResponse> preview(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID userId) {
        return ApiResponse.ok(erasures.preview(actor.id(), userId));
    }

    @GetMapping
    @Operation(
            summary = "How far the deletion of an account is",
            description =
                    "The latest order. Also answers after the account is gone, for 100 days. data is null when nobody ever ordered one.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The order with every part, or null"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<ErasureResponse> get(@PathVariable UUID userId) {
        return ApiResponse.ok(erasures.get(userId));
    }

    @PostMapping
    @Operation(
            summary = "Delete an account and everything that belongs to it",
            description =
                    "Locks the account, ends its sessions and emails the user at once. The deletion starts 24 hours later and cannot be undone after that. Needs the user's address and a fresh code from the administrator. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "FORBIDDEN, or INVALID_CODE for a wrong, old or used code"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown or deleted user"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "OWN_ACCOUNT, TARGET_IS_ADMIN, EMAIL_MISMATCH or ERASURE_PENDING"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED with details.retryAfterSeconds"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "AUTH_UNAVAILABLE. The account may be locked; repeating it is safe")
    })
    public ApiResponse<ErasureResponse> order(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID userId,
            @Valid @RequestBody EraseAccountRequest request) {
        return ApiResponse.ok(erasures.order(actor.id(), userId, request));
    }

    @PostMapping("/cancel")
    @Operation(
            summary = "Take a deletion back before it starts",
            description =
                    "The account is as open as it was, but signed out everywhere and without its access tokens. Needs a fresh code from the administrator, Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The cancelled order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "FORBIDDEN, or INVALID_CODE for a wrong, old or used code"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No open order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "ERASURE_STARTED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED with details.retryAfterSeconds"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "AUTH_UNAVAILABLE. Repeating it is safe")
    })
    public ApiResponse<ErasureResponse> cancel(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID userId,
            @Valid @RequestBody CancelErasureRequest request) {
        return ApiResponse.ok(erasures.cancel(actor.id(), userId, request.code()));
    }

    @PostMapping("/retry")
    @Operation(
            summary = "Go on with a deletion that stopped",
            description =
                    "Starts within a minute at the part that went wrong. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No open order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "ERASURE_NOT_FAILED")
    })
    public ApiResponse<ErasureResponse> retry(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID userId) {
        return ApiResponse.ok(erasures.retry(actor.id(), userId));
    }
}
