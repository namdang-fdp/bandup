package com.bandup.modules.identity.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.identity.dto.request.CreateApiTokenRequest;
import com.bandup.modules.identity.dto.response.ApiTokenResponse;
import com.bandup.modules.identity.dto.response.CreatedApiTokenResponse;
import com.bandup.modules.identity.service.ApiTokenService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/account/tokens", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(
        name = "Tokens",
        description =
                "Tokens for scripts and agents. A token opens only the intake routes and has none of its owner's permissions")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ApiTokenController {
    ApiTokenService tokens;

    @GetMapping
    @Operation(
            summary = "List own tokens",
            description = "Newest first, without the tokens themselves. Revoked ones are left out.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Own tokens"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<List<ApiTokenResponse>> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user) {
        return ApiResponse.ok(tokens.list(user.id()));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Create a token",
            description =
                    "The answer is the only time the token is shown. Lasts 90 days unless days says otherwise, 365 at most. Ten usable tokens a person. bulk needs user:manage now, and the ADMIN role at every use. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The token and its details"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "bulk without user:manage, or wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TOO_MANY_TOKENS")
    })
    public ApiResponse<CreatedApiTokenResponse> create(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Valid @RequestBody CreateApiTokenRequest request) {
        return ApiResponse.ok(tokens.create(user, request));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            summary = "Revoke a token",
            description = "Stops it at once. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "204",
                description = "Revoked"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No such token, already revoked, or the token of someone else")
    })
    public void revoke(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @PathVariable UUID id) {
        tokens.revoke(user.id(), id);
    }
}
