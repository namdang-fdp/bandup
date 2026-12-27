package com.bandup.modules.content.importing.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.content.importing.dto.response.TestSourceResponse;
import com.bandup.modules.content.importing.service.AiImportService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1, version = ApiConfiguration.VERSION)
@Tag(name = "Test source", description = "What AI read a test from, to check the copy against.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestSourceController {
    AiImportService imports;

    @GetMapping("/my/tests/{testId}/source")
    @PreAuthorize("hasAuthority('content:write')")
    @Operation(
            summary = "The files and text of your test",
            description =
                    "Both lists are empty for a test AI did not import. The text goes once the test is published. Needs content:write.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Files with their text, and places to check"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown test, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<TestSourceResponse> mine(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId) {
        return ApiResponse.ok(imports.source(actor.id(), testId));
    }

    @GetMapping("/admin/tests/{testId}/source")
    @PreAuthorize("hasAuthority('content:review')")
    @Operation(
            summary = "All text a submitted test was made from",
            description = "Hidden text included, without links to the files. Needs content:review.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Text and places to check"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown test, or a draft"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<TestSourceResponse> submitted(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId) {
        return ApiResponse.ok(imports.submittedSource(actor.id(), testId));
    }
}
