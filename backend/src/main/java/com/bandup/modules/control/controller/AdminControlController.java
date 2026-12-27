package com.bandup.modules.control.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.control.dto.request.AnnounceRequest;
import com.bandup.modules.control.dto.request.ChoosePersonRequest;
import com.bandup.modules.control.dto.request.ListActionsRequest;
import com.bandup.modules.control.dto.request.SaveSettingsRequest;
import com.bandup.modules.control.dto.request.SetLevelRequest;
import com.bandup.modules.control.dto.response.AdminActionResponse;
import com.bandup.modules.control.dto.response.AnnouncementResponse;
import com.bandup.modules.control.dto.response.FeaturePersonResponse;
import com.bandup.modules.control.dto.response.FeatureResponse;
import com.bandup.modules.control.dto.response.SettingResponse;
import com.bandup.modules.control.service.ActionService;
import com.bandup.modules.control.service.AnnouncementService;
import com.bandup.modules.control.service.FeatureService;
import com.bandup.modules.control.service.SettingService;

import jakarta.validation.Valid;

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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/admin", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('user:manage')")
@Tag(
        name = "Admin control",
        description =
                "Needs user:manage: the ADMIN role with MFA and a sign-in under 12 hours old. Every change is in the history.")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "403",
        description = "Missing permission, or a write with a wrong Origin or CSRF token")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AdminControlController {
    FeatureService features;
    SettingService settings;
    AnnouncementService announcements;
    ActionService actions;

    @GetMapping("/features")
    @Operation(summary = "List the switches", description = "Every feature with its level.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "All features")
    public ApiResponse<List<FeatureResponse>> features() {
        return ApiResponse.ok(features.list());
    }

    @PutMapping("/features/{feature}")
    @Operation(
            summary = "Set who may use a feature",
            description =
                    "Holds from the next request on. Work already accepted still finishes. The list of people stays.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "All features")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "LEVEL_NOT_POSSIBLE")
    public ApiResponse<List<FeatureResponse>> setLevel(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable String feature,
            @Valid @RequestBody SetLevelRequest request) {
        return ApiResponse.ok(features.setLevel(actor.id(), feature, request.level()));
    }

    @GetMapping("/features/{feature}/people")
    @Operation(
            summary = "List the people chosen for a feature",
            description = "The latest first, those whose time ran out included.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The list")
    public ApiResponse<List<FeaturePersonResponse>> people(@PathVariable String feature) {
        return ApiResponse.ok(features.people(feature));
    }

    @PutMapping("/features/{feature}/people/{userId}")
    @Operation(
            summary = "Choose a person for a feature",
            description = "Or change the end and the note. The user id is not checked.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The list")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "An end in the past, or a note over 200 characters")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "LEVEL_NOT_POSSIBLE")
    public ApiResponse<List<FeaturePersonResponse>> choose(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable String feature,
            @PathVariable UUID userId,
            @Valid @RequestBody ChoosePersonRequest request) {
        return ApiResponse.ok(features.choose(actor.id(), feature, userId, request));
    }

    @DeleteMapping("/features/{feature}/people/{userId}")
    @Operation(
            summary = "Take a person off the list",
            description = "Repeating it changes nothing.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The list")
    public ApiResponse<List<FeaturePersonResponse>> drop(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable String feature,
            @PathVariable UUID userId) {
        return ApiResponse.ok(features.drop(actor.id(), feature, userId));
    }

    @GetMapping("/users/{userId}/features")
    @Operation(
            summary = "List what a user was chosen for",
            description = "The same rows as the lists of the features.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The rows of this user")
    public ApiResponse<List<FeaturePersonResponse>> of(@PathVariable UUID userId) {
        return ApiResponse.ok(features.of(userId));
    }

    @GetMapping("/settings")
    @Operation(summary = "List the limits", description = "Null means no limit.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "All limits")
    public ApiResponse<List<SettingResponse>> settings() {
        return ApiResponse.ok(settings.list());
    }

    @PutMapping("/settings")
    @Operation(
            summary = "Change limits",
            description = "All together or none. What is left out stays as it is.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "All limits")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "An amount outside its range; details names the setting")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "CAPS_CROSSED")
    public ApiResponse<List<SettingResponse>> save(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody SaveSettingsRequest request) {
        return ApiResponse.ok(settings.save(actor.id(), request.amounts()));
    }

    @GetMapping("/announcement")
    @Operation(
            summary = "Read the announcement",
            description = "data is null when there is none, or when its time ran out.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "What learners see now")
    public ApiResponse<AnnouncementResponse> announcement() {
        return ApiResponse.ok(announcements.current());
    }

    @PutMapping("/announcement")
    @Operation(
            summary = "Announce something to everybody who is signed in",
            description = "Replaces the one before.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The announcement")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "No text, or an end in the past")
    public ApiResponse<AnnouncementResponse> announce(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody AnnounceRequest request) {
        return ApiResponse.ok(announcements.announce(actor.id(), request));
    }

    @DeleteMapping("/announcement")
    @Operation(
            summary = "Take the announcement down",
            description = "Repeating it changes nothing.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Gone")
    public ApiResponse<Void> withdraw(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        announcements.withdraw(actor.id());
        return ApiResponse.ok(null);
    }

    @GetMapping("/history")
    @Operation(
            summary = "List what administrators did",
            description = "Newest first. meta holds page, size, total.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "One page")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Invalid page or size")
    public ApiResponse<List<AdminActionResponse>> history(
            @Valid @ModelAttribute @ParameterObject ListActionsRequest request) {
        var found = actions.list(request.targetId(), request.page(), request.size());
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }
}
