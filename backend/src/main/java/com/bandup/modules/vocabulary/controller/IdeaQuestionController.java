package com.bandup.modules.vocabulary.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.modules.vocabulary.dto.response.ManagedIdeaQuestionResponse;
import com.bandup.modules.vocabulary.service.IdeaQuestionService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(
        path = ApiConfiguration.V1 + "/admin/idea-questions",
        version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('idea:manage')")
@Tag(
        name = "Idea questions",
        description =
                "Questions that came in packages, one at a time. Needs idea:manage: the ADMIN role with MFA and a sign-in under 12 hours old.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class IdeaQuestionController {
    IdeaQuestionService questions;

    @GetMapping("/{questionId}")
    @Operation(summary = "Read a question", description = "Whatever its status is.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The question"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown question")
    })
    public ApiResponse<ManagedIdeaQuestionResponse> get(@PathVariable UUID questionId) {
        return ApiResponse.ok(questions.get(questionId));
    }

    @PostMapping("/{questionId}/publish")
    @Operation(
            summary = "Publish a question",
            description =
                    "Learners see it from now on. Safe to repeat. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Published; data is null"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown question")
    })
    public ApiResponse<Void> publish(@PathVariable UUID questionId) {
        questions.publish(questionId);
        return ApiResponse.ok(null);
    }

    @PostMapping("/{questionId}/archive")
    @Operation(
            summary = "Take down a question",
            description =
                    "Also when learners have answered it: they can still read their answers. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Taken down; data is null"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown question"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "IDEA_QUESTION_DECIDED: learners do not see it")
    })
    public ApiResponse<Void> archive(@PathVariable UUID questionId) {
        questions.archive(questionId);
        return ApiResponse.ok(null);
    }
}
