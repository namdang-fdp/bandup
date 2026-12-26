package com.bandup.modules.identity.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.identity.dto.response.UserResponse;
import com.bandup.modules.identity.service.ProfileService;
import com.bandup.modules.identity.service.RoleService;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/admin/users", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('user:manage')")
@Tag(
        name = "Admin users",
        description = "Needs user:manage: the ADMIN role with MFA and a sign-in under 12 hours old")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AdminUserController {
    RoleService roles;
    ProfileService profiles;

    @GetMapping
    @Operation(summary = "List users", description = "Newest first. meta holds page, size, total.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of users"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid ids, page or size"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<List<UserResponse>> list(
            @Parameter(description = "Only these users; unknown ids are left out")
                    @RequestParam(required = false)
                    @Size(min = 1, max = 100)
                    Set<UUID> ids,
            @Parameter(description = "First page is 0")
                    @RequestParam(defaultValue = "0")
                    @Min(0)
                    @Max(100_000)
                    int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        var users = roles.list(ids, page, size);
        return ApiResponse.ok(
                users.getContent(), new PageResponse(page, size, users.getTotalElements()));
    }

    @PutMapping("/{userId}/roles/{role}")
    @Operation(
            summary = "Grant a role",
            description =
                    "Applies to the user's next request. Repeating it changes nothing. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "User with current roles"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown user or role"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "OWN_ROLE_CHANGE")
    })
    public ApiResponse<UserResponse> grant(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID userId,
            @Parameter(description = "ADMIN, CONTENT_REVIEWER or USER") @PathVariable String role) {
        return ApiResponse.ok(roles.grant(actor.id(), userId, role));
    }

    @DeleteMapping("/{userId}/roles/{role}")
    @Operation(
            summary = "Revoke a role",
            description =
                    "Applies to the user's next request. Repeating it changes nothing. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "User with current roles"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown user or role"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "OWN_ROLE_CHANGE")
    })
    public ApiResponse<UserResponse> revoke(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID userId,
            @Parameter(description = "ADMIN, CONTENT_REVIEWER or USER") @PathVariable String role) {
        return ApiResponse.ok(roles.revoke(actor.id(), userId, role));
    }

    @DeleteMapping("/{userId}/public-page")
    @Operation(
            summary = "Take down a public page",
            description =
                    "Hides it, deletes the picture, the cover, the introduction and the handle, and resets the name. The learner may start again; lock the account to stop that. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Taken down, also when there was nothing"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown or deleted user")
    })
    public ApiResponse<Void> clearPublicPage(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID userId) {
        profiles.clearPublicPage(actor.id(), userId);
        return ApiResponse.ok(null);
    }
}
