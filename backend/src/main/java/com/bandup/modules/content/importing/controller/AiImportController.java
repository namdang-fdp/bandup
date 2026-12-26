package com.bandup.modules.content.importing.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.content.catalog.dto.response.UploadResponse;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.importing.dto.request.CreateSourceUploadRequest;
import com.bandup.modules.content.importing.dto.request.StartAiImportRequest;
import com.bandup.modules.content.importing.dto.response.AiImportOverviewResponse;
import com.bandup.modules.content.importing.dto.response.AiImportResponse;
import com.bandup.modules.content.importing.service.AiImportService;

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

import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/my/test-imports", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('content:write')")
@Tag(
        name = "Test import by AI",
        description =
                "Create a draft from files or pasted text. Works in the background and takes one use of AI_TEST_IMPORT, except for administrators. Needs content:write.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AiImportController {
    AiImportService imports;

    @GetMapping
    @Operation(
            summary = "Your imports by AI",
            description = "Uses left, and the import that runs or failed last.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Uses and import"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<AiImportOverviewResponse> overview(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(imports.overview(actor.id(), TestDraftService.limited(actor)));
    }

    @PostMapping("/uploads")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Get a form to upload one source file",
            description =
                    "At most 20 MB. The form works for ten minutes. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "Form fields and URL"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Not a kind of file AI can read"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<UploadResponse> createUpload(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody CreateSourceUploadRequest request) {
        return ApiResponse.ok(imports.createUpload(actor.id(), request));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            summary = "Read a test with AI",
            description =
                    "Up to 30 pages, 20 MB and 120000 characters together. Forgets your last failed import. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "202",
                description = "The import, which runs in the background"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid field, no test in it, or an unusable upload"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description =
                        "Missing permission, wrong Origin or CSRF token, or the plan: FEATURE_LOCKED, FREE_AI_NOT_CLAIMED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "The upload is gone"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "AI_WORK_RUNNING, AI_BUDGET_SPENT, TOO_MANY_DRAFTS, QUOTA_EXCEEDED or FREE_AI_SOLD_OUT"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "422",
                description = "IMPORT_FILES_TOO_LARGE"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "AI_WORK_UNAVAILABLE or STORAGE_UNAVAILABLE")
    })
    public ApiResponse<AiImportResponse> start(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody StartAiImportRequest request) {
        return ApiResponse.ok(imports.start(actor.id(), TestDraftService.limited(actor), request));
    }

    @GetMapping("/{importId}")
    @Operation(summary = "Read one import", description = "Ask again until it is done or failed.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The import"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown import, or not yours")
    })
    public ApiResponse<AiImportResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID importId) {
        return ApiResponse.ok(imports.get(actor.id(), importId));
    }

    @PostMapping("/{importId}/retry")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            summary = "Try a failed import again",
            description =
                    "A new import with the same files, which takes a use again. The failed one is gone. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "202",
                description = "The new import"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description =
                        "Missing permission, wrong Origin or CSRF token, or the plan: FEATURE_LOCKED, FREE_AI_NOT_CLAIMED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown import, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "IMPORT_NOT_FAILED, AI_WORK_RUNNING, AI_BUDGET_SPENT, TOO_MANY_DRAFTS, QUOTA_EXCEEDED or FREE_AI_SOLD_OUT"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "AI_WORK_UNAVAILABLE")
    })
    public ApiResponse<AiImportResponse> retry(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID importId) {
        return ApiResponse.ok(imports.retry(actor.id(), TestDraftService.limited(actor), importId));
    }

    @DeleteMapping("/{importId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            summary = "Forget a failed import",
            description = "With its files. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "204",
                description = "Gone"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown import, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "IMPORT_NOT_FAILED")
    })
    public void delete(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID importId) {
        imports.delete(actor.id(), importId);
    }
}
