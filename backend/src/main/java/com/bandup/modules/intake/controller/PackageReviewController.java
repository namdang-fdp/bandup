package com.bandup.modules.intake.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.intake.dto.request.ListReviewPackagesRequest;
import com.bandup.modules.intake.dto.request.PackageItemsRequest;
import com.bandup.modules.intake.dto.request.RetractPackageRequest;
import com.bandup.modules.intake.dto.request.ReturnPackageRequest;
import com.bandup.modules.intake.dto.request.ViewItemRequest;
import com.bandup.modules.intake.dto.response.PackageActionResponse;
import com.bandup.modules.intake.dto.response.ReviewPackageResponse;
import com.bandup.modules.intake.dto.response.ReviewPackageSummaryResponse;
import com.bandup.modules.intake.dto.response.SolveCostResponse;
import com.bandup.modules.intake.service.PackageReviewService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
@RequestMapping(
        path = ApiConfiguration.V1 + "/admin/intake/packages",
        version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('content:review')")
@Tag(
        name = "Package review",
        description =
                "Decide on many items at once. Needs content:review and a session; a token never reviews. Single tests are decided under Test review.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PackageReviewController {
    PackageReviewService reviews;

    @GetMapping
    @Operation(
            summary = "List packages that ask for a review",
            description = "Newest first, also those that are done. meta holds page, size, total.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid page or size"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission")
    })
    public ApiResponse<List<ReviewPackageSummaryResponse>> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @ModelAttribute @ParameterObject ListReviewPackagesRequest request) {
        var found = reviews.list(actor, request);
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }

    @GetMapping("/{id}")
    @Operation(
            summary = "Read a package as a reviewer",
            description =
                    "Every item with what the machine noticed, your samples and the last action. While processing is true or action.status is RUNNING, ask again in a few seconds.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The package"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown package, or one that asks for no review")
    })
    public ApiResponse<ReviewPackageResponse> get(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID id) {
        return ApiResponse.ok(reviews.get(actor, id));
    }

    @PostMapping("/{id}/items/{itemId}/view")
    @Operation(
            summary = "Say that you opened an item",
            description =
                    "Counts for your samples. Opening another revision of the same item counts apart.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Remembered"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown package or item"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "ITEM_CHANGED: this revision does not wait any more")
    })
    public ApiResponse<Void> view(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID id,
            @PathVariable UUID itemId,
            @Valid @RequestBody ViewItemRequest request) {
        reviews.view(actor, id, itemId, request.revision());
        return ApiResponse.ok(null);
    }

    @PostMapping("/{id}/publish")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            summary = "Publish many items",
            description =
                    "Runs in the background. Only items the machine had nothing to say about are published; everything else is left behind with a reason. Needs what the type asks for, content:publish for a test.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "202",
                description = "The action, still running"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "No items, or more than 200"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown package, or one that asks for no review"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "SAMPLES_UNREAD with details.needed and details.read. OWN_PACKAGE: you sent it and are not an administrator. PACKAGE_BUSY")
    })
    public ApiResponse<PackageActionResponse> publish(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID id,
            @Valid @RequestBody PackageItemsRequest request) {
        return ApiResponse.ok(reviews.publish(actor, id, request.items()));
    }

    @PostMapping("/{id}/return")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            summary = "Return many items with one note",
            description =
                    "Runs in the background. They become drafts of the sender again, who gets one notification.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "202",
                description = "The action, still running"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "No items, more than 200, or a missing note"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown package, or one that asks for no review"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "PACKAGE_BUSY")
    })
    public ApiResponse<PackageActionResponse> giveBack(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID id,
            @Valid @RequestBody ReturnPackageRequest request) {
        return ApiResponse.ok(reviews.giveBack(actor, id, request.items(), request.note()));
    }

    @PostMapping("/{id}/retract")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            summary = "Take down a package",
            description =
                    "Runs in the background. Takes down everything learners see of it, newer versions included. Attempts stay. Needs what the type asks for, content:publish for a test.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "202",
                description = "The action, still running"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Missing or too long note"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown package, or one that asks for no review"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "PACKAGE_BUSY")
    })
    public ApiResponse<PackageActionResponse> retract(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID id,
            @Valid @RequestBody RetractPackageRequest request) {
        return ApiResponse.ok(reviews.retract(actor, id, request.note()));
    }

    @PostMapping("/{id}/solve-cost")
    @Operation(
            summary = "Ask what solving items again would cost",
            description = "Free, and nothing starts. At most 30 a minute and 500 a day.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "USD"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "No items, or more than 200"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown package, or AI cannot solve this type"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "RATE_LIMITED"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "AI_WORK_UNAVAILABLE")
    })
    public ApiResponse<SolveCostResponse> solveCost(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID id,
            @Valid @RequestBody PackageItemsRequest request) {
        return ApiResponse.ok(reviews.solveCost(actor, id, request.items()));
    }

    @PostMapping("/{id}/solve")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            summary = "Have AI solve items again",
            description =
                    "Runs in the background, for money. AI does not see the key; where it disagrees the item needs a review. It stops when packages have cost 1 USD today.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "202",
                description = "The action, still running"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "No items, or more than 200"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown package, or AI cannot solve this type"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "PACKAGE_BUSY, AI_WORK_RUNNING or AI_BUDGET_SPENT"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "AI_WORK_UNAVAILABLE")
    })
    public ApiResponse<PackageActionResponse> solve(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID id,
            @Valid @RequestBody PackageItemsRequest request) {
        return ApiResponse.ok(reviews.solve(actor, id, request.items()));
    }
}
