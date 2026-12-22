package com.bandup.modules.identity.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.identity.dto.request.UpdateProfileRequest;
import com.bandup.modules.identity.dto.request.UpdateUiLocaleRequest;
import com.bandup.modules.identity.dto.response.ProfileResponse;
import com.bandup.modules.identity.service.ProfileService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/profile", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(name = "Profile", description = "The signed-in learner's own profile")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ProfileController {
    ProfileService profiles;

    @GetMapping
    @Operation(
            summary = "Read own profile",
            description = "Returns defaults when nothing was saved yet.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Current profile"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<ProfileResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user) {
        return ApiResponse.ok(profiles.get(user.id()));
    }

    @PutMapping
    @Operation(
            summary = "Replace own profile",
            description =
                    "Replaces every listed field; the UI locale is untouched. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Saved profile"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST, or INVALID_PROFILE with details.field"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token")
    })
    public ApiResponse<ProfileResponse> update(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Valid @RequestBody UpdateProfileRequest request) {
        return ApiResponse.ok(profiles.update(user.id(), request));
    }

    @PutMapping("/ui-locale")
    @Operation(
            summary = "Change own UI locale",
            description = "Applies to every device. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Saved profile"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Locale is not vi or en"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token")
    })
    public ApiResponse<ProfileResponse> updateUiLocale(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Valid @RequestBody UpdateUiLocaleRequest request) {
        return ApiResponse.ok(profiles.updateUiLocale(user.id(), request.uiLocale()));
    }
}
