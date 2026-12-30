package com.bandup.modules.practice.attempt.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.practice.attempt.dto.request.SaveMarksRequest;
import com.bandup.modules.practice.attempt.dto.response.SectionMarksResponse;
import com.bandup.modules.practice.attempt.service.MarksService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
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
@RequestMapping(
        path = ApiConfiguration.V1 + "/attempts/{attemptId}",
        version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(name = "Attempts")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class MarksController {
    MarksService marks;

    @GetMapping("/marks")
    @Operation(
            summary = "Read my marks",
            description =
                    "Highlights, notes, scratch pad, options that were ruled out and words, for every part. Also after submitting. Mock exams have the same id here.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The marks of each part, in the order of the paper"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown attempt, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TEST_UNDER_EXAM: a mock exam on this test is running")
    })
    public ApiResponse<List<SectionMarksResponse>> readMarks(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID attemptId) {
        return ApiResponse.ok(marks.list(actor.id(), attemptId));
    }

    @PutMapping("/sections/{sectionId}/marks")
    @Operation(
            summary = "Save my marks",
            description =
                    "Replaces all marks of one reading or writing part while it takes answers. A mock exam takes no words, and a writing part neither words nor ruled out options. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The marks with their new revision"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description =
                        "Over a limit, not a reading or writing part, a question of another part, or something this part does not take"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown attempt or part, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "MARKS_CHANGED with the newer marks in details, ATTEMPT_CLOSED, ATTEMPT_EXPIRED, EXAM_PART_CLOSED, EXAM_ON_BREAK, EXAM_TIME_UP or EXAM_CLOSED")
    })
    public ApiResponse<SectionMarksResponse> saveMarks(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID attemptId,
            @PathVariable UUID sectionId,
            @Valid @RequestBody SaveMarksRequest request) {
        return ApiResponse.ok(marks.save(actor.id(), attemptId, sectionId, request));
    }
}
