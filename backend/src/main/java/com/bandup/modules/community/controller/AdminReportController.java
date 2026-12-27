package com.bandup.modules.community.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.community.dto.request.ListPageRequest;
import com.bandup.modules.community.dto.request.SwitchRequest;
import com.bandup.modules.community.dto.response.ReportResponse;
import com.bandup.modules.community.service.BlogReportService;
import com.bandup.modules.community.service.CommentService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/admin", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('blog:review')")
@Tag(
        name = "Blog reports",
        description =
                "What readers reported about articles and comments. Needs blog:review. Only administrators decide about their own content.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AdminReportController {
    BlogReportService reports;
    CommentService comments;

    @GetMapping("/blog/reports")
    @Operation(
            summary = "List open reports",
            description = "Oldest first, with what they are about.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of reports"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token")
    })
    public ApiResponse<List<ReportResponse>> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @ModelAttribute @ParameterObject ListPageRequest request) {
        var page = reports.list(actor, request);
        return ApiResponse.ok(
                page.getContent(),
                new PageResponse(page.getNumber(), page.getSize(), page.getTotalElements()));
    }

    @PostMapping("/blog/reports/{reportId}/resolve")
    @Operation(
            summary = "Close a report as handled",
            description =
                    "Taking the article down or hiding the comment does it too. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Closed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No such report"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "REPORT_CLOSED or OWN_POST")
    })
    public ApiResponse<Void> resolve(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID reportId) {
        reports.resolve(actor, reportId);
        return ApiResponse.ok(null);
    }

    @PostMapping("/blog/reports/{reportId}/dismiss")
    @Operation(
            summary = "Close a report without a reason to act",
            description = "Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Closed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No such report"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "REPORT_CLOSED or OWN_POST")
    })
    public ApiResponse<Void> dismiss(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID reportId) {
        reports.dismiss(actor, reportId);
        return ApiResponse.ok(null);
    }

    @PutMapping("/comments/{commentId}/hidden")
    @Operation(
            summary = "Hide a comment or show it again",
            description =
                    "Its author still sees it, marked as hidden. Hiding closes the reports about it. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Changed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No such comment"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "OWN_POST")
    })
    public ApiResponse<Void> setHidden(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID commentId,
            @Valid @RequestBody SwitchRequest request) {
        comments.setHidden(actor, commentId, request.on());
        return ApiResponse.ok(null);
    }
}
