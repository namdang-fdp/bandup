package com.bandup.modules.vocabulary.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.vocabulary.dto.request.AddIdeaQuestionsRequest;
import com.bandup.modules.vocabulary.dto.request.ListMissingTermsRequest;
import com.bandup.modules.vocabulary.dto.request.SubmitIdeaRequest;
import com.bandup.modules.vocabulary.dto.response.IdeaOverviewResponse;
import com.bandup.modules.vocabulary.dto.response.IdeaResponse;
import com.bandup.modules.vocabulary.dto.response.MissingTermResponse;
import com.bandup.modules.vocabulary.service.IdeaQuestionService;
import com.bandup.modules.vocabulary.service.IdeaService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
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
@RequestMapping(path = ApiConfiguration.V1 + "/ideas", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(
        name = "Ideas",
        description =
                "Answer a question in English, with Vietnamese where a word is missing. AI fills the gaps in, and the missing words can become cards.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class IdeaController {
    IdeaService ideas;
    IdeaQuestionService questions;

    @GetMapping
    @Operation(
            summary = "List the questions",
            description = "With my newest answer to each. There are no hints or samples here.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "All questions, in order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<IdeaOverviewResponse> overview(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(ideas.overview(actor.id()));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            summary = "Submit an answer",
            description =
                    "Feedback follows within a minute or two: read the answer until its status changes. After FAILED submit the text again. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "202",
                description = "Saved and waiting for feedback"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body; nothing was saved"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown question"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "IDEA_IN_PROGRESS, IDEA_LIMIT_REACHED or IDEA_SOLD_OUT; nothing was saved"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Submitted too fast"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "IDEA_UNAVAILABLE; nothing was saved")
    })
    public ApiResponse<IdeaResponse> submit(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody SubmitIdeaRequest request) {
        return ApiResponse.ok(ideas.submit(actor.id(), request));
    }

    @PostMapping("/questions")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('idea:manage')")
    @Operation(
            summary = "Add questions",
            description =
                    "Learners see them at once, after the questions that are there. A question whose English text is there already is skipped, so a request without a reply can be sent again. Saves all of the others or none. Needs idea:manage, Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The questions that were new, in the order sent"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body; nothing was saved"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "No idea:manage, wrong Origin or CSRF token")
    })
    public ApiResponse<List<IdeaOverviewResponse.Question>> addQuestions(
            @Valid @RequestBody AddIdeaQuestionsRequest request) {
        return ApiResponse.ok(questions.add(request));
    }

    @DeleteMapping("/questions/{questionId}")
    @PreAuthorize("hasAuthority('idea:manage')")
    @Operation(
            summary = "Delete a question",
            description =
                    "Only while nobody has answered it. Needs idea:manage, Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Deleted; there is no data"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "No idea:manage, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown question"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "IDEA_QUESTION_ANSWERED")
    })
    public ApiResponse<Void> deleteQuestion(@PathVariable UUID questionId) {
        questions.delete(questionId);
        return ApiResponse.ok(null);
    }

    @GetMapping("/{ideaId}")
    @Operation(summary = "Read my answer", description = "With its feedback once that is ready.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The answer"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown answer, or not yours")
    })
    public ApiResponse<IdeaResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID ideaId) {
        return ApiResponse.ok(ideas.get(actor.id(), ideaId));
    }

    @GetMapping("/terms")
    @Operation(
            summary = "List my missing words",
            description =
                    "What I could only say in Vietnamese, newest first, each word once. meta holds page, size, total.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of words"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid page or size"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<List<MissingTermResponse>> terms(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @ModelAttribute @ParameterObject ListMissingTermsRequest request) {
        var found = ideas.terms(actor.id(), request);
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }

    @PostMapping("/{ideaId}/terms/{termId}/card")
    @Operation(
            summary = "Save a missing word as a card",
            description =
                    "Into the deck that got the last one, or a new deck. Safe to repeat. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The word with its deck"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown answer or word, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TOO_MANY_DECKS"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Wrote too fast")
    })
    public ApiResponse<MissingTermResponse> save(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID ideaId,
            @PathVariable UUID termId) {
        return ApiResponse.ok(ideas.saveTerm(actor.id(), ideaId, termId));
    }
}
