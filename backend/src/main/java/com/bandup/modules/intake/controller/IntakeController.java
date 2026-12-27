package com.bandup.modules.intake.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.common.security.TokenAuthenticator.Token;
import com.bandup.modules.intake.dto.request.CreateIntakeUploadRequest;
import com.bandup.modules.intake.dto.request.ListPackagesRequest;
import com.bandup.modules.intake.dto.request.SendPackageRequest;
import com.bandup.modules.intake.dto.response.IntakeTypeDetailResponse;
import com.bandup.modules.intake.dto.response.IntakeTypeResponse;
import com.bandup.modules.intake.dto.response.IntakeUploadResponse;
import com.bandup.modules.intake.dto.response.PackageCheckResponse;
import com.bandup.modules.intake.dto.response.PackageResponse;
import com.bandup.modules.intake.dto.response.PackageSummaryResponse;
import com.bandup.modules.intake.service.IntakeTypeService;
import com.bandup.modules.intake.service.PackageService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.annotation.CurrentSecurityContext;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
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
@RequestMapping(path = ApiConfiguration.V1 + "/intake", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(
        name = "Intake",
        description =
                "Send content in packages, from a script or an agent. Give the token in Authorization: Bearer; these routes then need no cookie, Origin or X-XSRF-TOKEN. Reading also works with a session. Learners see nothing before a reviewer publishes it")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class IntakeController {
    IntakeTypeService types;
    PackageService packages;

    @GetMapping("/types")
    @Operation(
            summary = "List the types of content",
            description = "allowed says whether you may send it.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "All types"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid token or session")
    })
    public ApiResponse<List<IntakeTypeResponse>> types(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Parameter(hidden = true) @CurrentSecurityContext(expression = "authentication.details")
                    Object details) {
        boolean bulk = details instanceof Token token && token.bulk();
        return ApiResponse.ok(types.list(user.id(), bulk));
    }

    @GetMapping("/types/{code}")
    @Operation(
            summary = "Read the shape of a type",
            description = "JSON Schema of the data of one item, and an example that is accepted.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Schema and example"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid token or session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "UNKNOWN_TYPE")
    })
    public ApiResponse<IntakeTypeDetailResponse> type(@PathVariable String code) {
        return ApiResponse.ok(types.get(code));
    }

    @PostMapping("/check")
    @PreAuthorize("hasAuthority('intake:send')")
    @Operation(
            summary = "Check a package without sending it",
            description =
                    "Stores nothing. Takes the body of a package and says for each item whether it would be accepted and what the machine noticed. At most 20 a minute and 500 a day.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One result for each item, in the order sent"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description =
                        "INVALID_REQUEST, TOO_MANY_ITEMS with details.max, DUPLICATE_REF with details.ref, or SOURCE_REQUIRED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Not a token, you may not send this type, or BULK_TOKEN_REQUIRED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "UNKNOWN_TYPE"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "413",
                description = "CONTENT_TOO_LARGE")
    })
    public ApiResponse<PackageCheckResponse> check(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Parameter(hidden = true) @CurrentSecurityContext(expression = "authentication.details")
                    Token token,
            @Valid @RequestBody SendPackageRequest request) {
        return ApiResponse.ok(packages.check(user.id(), token, request));
    }

    @PostMapping("/uploads")
    @PreAuthorize("hasAuthority('intake:send')")
    @Operation(
            summary = "Prepare the upload of a file",
            description =
                    "Returns a form, valid for 10 minutes, that posts one file straight to storage. An unused file is deleted after a day. An ordinary token shares 20 a minute and 30 a day with the web; a bulk token has 100 and 1000.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Signed form"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Unsupported kind or content type"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Not a token, you may not send this type, or BULK_TOKEN_REQUIRED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "UNKNOWN_TYPE"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED with details.retryAfterSeconds"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<IntakeUploadResponse> upload(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Parameter(hidden = true) @CurrentSecurityContext(expression = "authentication.details")
                    Token token,
            @Valid @RequestBody CreateIntakeUploadRequest request) {
        return ApiResponse.ok(packages.upload(user.id(), token, request));
    }

    @PostMapping("/packages")
    @PreAuthorize("hasAuthority('intake:send')")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            summary = "Send a package",
            description =
                    "Works in the background: read the package again until processing is false. A bad item does not stop the others. The same senderRef with the same content gives the package that is already there. An ordinary token sends 20 items and 2 MB a package and 20 packages a day; a bulk token 200 items, 10 MB and 500.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "202",
                description = "The package"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description =
                        "INVALID_REQUEST, TOO_MANY_ITEMS with details.max, DUPLICATE_REF with details.ref, or SOURCE_REQUIRED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Not a token, you may not send this type, or BULK_TOKEN_REQUIRED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "UNKNOWN_TYPE"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "SENDER_REF_USED: sent before with other content"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "413",
                description = "CONTENT_TOO_LARGE")
    })
    public ApiResponse<PackageResponse> send(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Parameter(hidden = true) @CurrentSecurityContext(expression = "authentication.details")
                    Token token,
            @Valid @RequestBody SendPackageRequest request) {
        return ApiResponse.ok(packages.send(user.id(), token, request));
    }

    @GetMapping("/packages")
    @Operation(
            summary = "List own packages",
            description = "Newest first. senderRef finds one. meta holds page, size, total.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of packages"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid page or size"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid token or session")
    })
    public ApiResponse<List<PackageSummaryResponse>> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @Valid @ModelAttribute @ParameterObject ListPackagesRequest request) {
        var found = packages.list(user.id(), request);
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }

    @GetMapping("/packages/{id}")
    @Operation(
            summary = "Read an own package",
            description = "What became of every item, as it is now.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The package"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid token or session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No such package, or the package of someone else")
    })
    public ApiResponse<PackageResponse> get(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal user,
            @PathVariable UUID id) {
        return ApiResponse.ok(packages.get(user.id(), id));
    }
}
