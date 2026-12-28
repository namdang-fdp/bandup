package com.bandup.modules.identity.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.identity.dto.request.SavePictureRequest;
import com.bandup.modules.identity.dto.request.UpdateProfileRequest;
import com.bandup.modules.identity.dto.request.UpdatePublicPageRequest;
import com.bandup.modules.identity.dto.request.UpdateUiLocaleRequest;
import com.bandup.modules.identity.dto.request.UpdateVisibilityRequest;
import com.bandup.modules.identity.dto.response.PictureUploadResponse;
import com.bandup.modules.identity.dto.response.ProfileResponse;
import com.bandup.modules.identity.service.ProfileService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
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

    @PostMapping("/avatar/uploads")
    @Operation(
            summary = "Prepare a picture upload",
            description =
                    "Returns a form, valid for 10 minutes, that posts one JPEG of at most 1 MB straight to storage. At most 10 a minute and 30 a day. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Signed form"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED with details.retryAfterSeconds"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<PictureUploadResponse> createAvatarUpload(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user) {
        return ApiResponse.ok(profiles.createAvatarUpload(user.id()));
    }

    @PutMapping("/avatar")
    @Operation(
            summary = "Set own picture",
            description = "Replaces the one before. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Saved profile"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Not a JPEG of at most 1 MB"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token, or the upload of someone else"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Nothing was uploaded under this key"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<ProfileResponse> saveAvatar(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Valid @RequestBody SavePictureRequest request) {
        return ApiResponse.ok(profiles.saveAvatar(user.id(), request.uploadKey()));
    }

    @DeleteMapping("/avatar")
    @Operation(
            summary = "Remove own picture",
            description = "Also succeeds without one. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Saved profile"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token")
    })
    public ApiResponse<ProfileResponse> deleteAvatar(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user) {
        return ApiResponse.ok(profiles.deleteAvatar(user.id()));
    }

    @PostMapping("/cover/uploads")
    @Operation(
            summary = "Prepare a cover upload",
            description =
                    "Returns a form, valid for 10 minutes, that posts one JPEG of at most 1 MB straight to storage. At most 10 a minute and 30 a day. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Signed form"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED with details.retryAfterSeconds"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<PictureUploadResponse> createCoverUpload(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user) {
        return ApiResponse.ok(profiles.createCoverUpload(user.id()));
    }

    @PutMapping("/cover")
    @Operation(
            summary = "Set own cover",
            description = "Replaces the one before. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Saved profile"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Not a JPEG of at most 1 MB"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token, or the upload of someone else"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Nothing was uploaded under this key"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<ProfileResponse> saveCover(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Valid @RequestBody SavePictureRequest request) {
        return ApiResponse.ok(profiles.saveCover(user.id(), request.uploadKey()));
    }

    @DeleteMapping("/cover")
    @Operation(
            summary = "Remove own cover",
            description = "Also succeeds without one. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Saved profile"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token")
    })
    public ApiResponse<ProfileResponse> deleteCover(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user) {
        return ApiResponse.ok(profiles.deleteCover(user.id()));
    }

    @PutMapping("/public-page")
    @Operation(
            summary = "Set the address and the introduction of own public page",
            description =
                    "Does not show the page to anybody. The first change of a handle is free, later ones wait 30 days. At most 10 tries a minute and 30 a day. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Saved profile"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "HANDLE_TAKEN, also for reserved names, or HANDLE_LOCKED with details.changeableAt"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED with details.retryAfterSeconds")
    })
    public ApiResponse<ProfileResponse> updatePublicPage(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Valid @RequestBody UpdatePublicPageRequest request) {
        return ApiResponse.ok(profiles.updatePublicPage(user.id(), request));
    }

    @PutMapping("/visibility")
    @Operation(
            summary = "Show or hide own public page",
            description = "Applies at once. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Saved profile"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description =
                        "INVALID_REQUEST, or INVALID_PROFILE with details.field handle when none was picked yet"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token")
    })
    public ApiResponse<ProfileResponse> updateVisibility(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Valid @RequestBody UpdateVisibilityRequest request) {
        return ApiResponse.ok(profiles.updateVisibility(user.id(), request.visible()));
    }

    @PutMapping("/onboarding/{mark}")
    @Operation(
            summary = "Mark a step of the first visit or an introduction as seen",
            description =
                    "Applies to every device. Repeating it changes nothing. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Saved profile"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Unknown mark"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token")
    })
    public ApiResponse<ProfileResponse> markOnboarding(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Parameter(
                            description =
                                    "GOAL, HABIT, START, PRACTICE, MOCK_EXAM, LISTENING, SPEAKING, REVIEW, DECKS, IDEAS, ROOMS or LEAGUE")
                    @PathVariable
                    String mark) {
        return ApiResponse.ok(profiles.mark(user.id(), mark));
    }
}
