package com.bandup.modules.practice.speaking.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.practice.speaking.dto.request.CreateExaminerRequest;
import com.bandup.modules.practice.speaking.dto.request.SaveExaminerRequest;
import com.bandup.modules.practice.speaking.dto.request.ShareExaminerRequest;
import com.bandup.modules.practice.speaking.dto.response.ExaminerListResponse;
import com.bandup.modules.practice.speaking.dto.response.ExaminerResponse;
import com.bandup.modules.practice.speaking.dto.response.ExaminerUploadResponse;
import com.bandup.modules.practice.speaking.service.ExaminerService;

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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(
        path = ApiConfiguration.V1 + "/speaking/examiners",
        version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(
        name = "Speaking examiners",
        description =
                "Faces and voices for the speaking room. Learners make their own with Avaturn.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ExaminerController {
    ExaminerService examiners;

    @GetMapping
    @Operation(
            summary = "List examiners",
            description =
                    "The shared ones and mine, the voices they can have, and how many more I can make. Read it again while one is CONVERTING.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The examiners"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<ExaminerListResponse> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(examiners.list(actor.id()));
    }

    @PostMapping("/uploads")
    @Operation(
            summary = "Prepare an upload",
            description =
                    "A form for one GLB file of at most 50 MB, for 10 minutes. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The form"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "EXAMINER_LIMIT"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "EXAMINER_UNAVAILABLE or STORAGE_UNAVAILABLE")
    })
    public ApiResponse<ExaminerUploadResponse> upload(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(examiners.upload(actor.id()));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            summary = "Make an examiner",
            description =
                    "Converts the uploaded Avaturn export, which must have face animations (type T2). It takes seconds to minutes. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "202",
                description = "CONVERTING"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Malformed body, unknown voice, or a file of another kind"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "The upload of somebody else"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Nothing was uploaded"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "EXAMINER_LIMIT"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "EXAMINER_UNAVAILABLE or STORAGE_UNAVAILABLE")
    })
    public ApiResponse<ExaminerResponse> create(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody CreateExaminerRequest request) {
        return ApiResponse.ok(examiners.create(actor.id(), request));
    }

    @PutMapping("/{examinerId}")
    @Operation(
            summary = "Change the name and the voice",
            description = "Only my own. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Changed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Malformed body or unknown voice"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown, or not mine")
    })
    public ApiResponse<ExaminerResponse> save(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID examinerId,
            @Valid @RequestBody SaveExaminerRequest request) {
        return ApiResponse.ok(examiners.save(actor.id(), examinerId, request));
    }

    @PutMapping("/{examinerId}/shared")
    @PreAuthorize("hasAuthority('content:publish')")
    @Operation(
            summary = "Share one of my examiners with everybody",
            description =
                    "Needs content:publish. Only somebody who may show this face should do it. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Changed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown, or not mine"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "EXAMINER_NOT_READY")
    })
    public ApiResponse<ExaminerResponse> share(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID examinerId,
            @Valid @RequestBody ShareExaminerRequest request) {
        return ApiResponse.ok(examiners.share(actor.id(), examinerId, request.shared()));
    }

    @DeleteMapping("/{examinerId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            summary = "Delete one of my examiners",
            description =
                    "The files go too. Old sessions stay, without the face. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "204",
                description = "Deleted"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown, or not mine")
    })
    public void delete(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID examinerId) {
        examiners.delete(actor.id(), examinerId);
    }
}
