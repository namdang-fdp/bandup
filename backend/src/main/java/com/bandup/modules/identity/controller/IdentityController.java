package com.bandup.modules.identity.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@Tag(name = "Identity")
public class IdentityController {
    @GetMapping(path = ApiConfiguration.V1 + "/auth/me", version = ApiConfiguration.VERSION)
    @PreAuthorize("isAuthenticated()")
    @Operation(
            summary = "Read current identity",
            description =
                    "Requires a valid Better Auth session cookie. Returns the application identity, the permissions usable in this session and whether ADMIN is usable.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Current identity"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Inactive account"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "Authentication unavailable")
    })
    public ApiResponse<Principal> me(@AuthenticationPrincipal Principal user) {
        return ApiResponse.ok(user);
    }
}
