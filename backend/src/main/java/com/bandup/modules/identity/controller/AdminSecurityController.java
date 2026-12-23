package com.bandup.modules.identity.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.identity.dto.request.SecurityActionRequest;
import com.bandup.modules.identity.dto.response.UserResponse;
import com.bandup.modules.identity.service.AccountSecurityService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
        path = ApiConfiguration.V1 + "/admin/users/{userId}/security-actions",
        version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('user:manage')")
@Tag(name = "Admin users")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AdminSecurityController {
    AccountSecurityService security;

    @PostMapping
    @Operation(
            summary = "Lock, unlock, sign out or reset the two-factor of another account",
            description =
                    "Each call needs a fresh code from the administrator. Every action ends all of the user's sessions and emails them. Five calls a minute, 50 a day. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "User with the current status"),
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
                description = "OWN_ACCOUNT, TARGET_IS_ADMIN, EMAIL_MISMATCH or NO_TWO_FACTOR"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED with details.retryAfterSeconds"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description =
                        "AUTH_UNAVAILABLE. The action may have happened; repeating it is safe")
    })
    public ApiResponse<UserResponse> apply(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID userId,
            @Valid @RequestBody SecurityActionRequest request) {
        return ApiResponse.ok(security.apply(actor.id(), userId, request));
    }
}
