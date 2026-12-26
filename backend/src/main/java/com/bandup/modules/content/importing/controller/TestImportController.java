package com.bandup.modules.content.importing.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.importing.dto.response.ImportTestResponse;
import com.bandup.modules.content.importing.service.TestImportService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/my/tests", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('content:write')")
@Tag(name = "Test import", description = "Create a draft from a JSON file. Needs content:write.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestImportController {
    TestImportService imports;

    @PostMapping("/import")
    @Operation(
            summary = "Import a test",
            description =
                    "Takes the same body as creating a draft, without media. Sending the same content again returns the first test as it is now. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The draft, and whether it is new"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid field, or media in the file"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TOO_MANY_DRAFTS: at most 100 drafts and tests in review")
    })
    public ApiResponse<ImportTestResponse> importTest(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody SaveTestRequest request) {
        return ApiResponse.ok(
                imports.importTest(actor.id(), TestDraftService.limited(actor), request));
    }
}
