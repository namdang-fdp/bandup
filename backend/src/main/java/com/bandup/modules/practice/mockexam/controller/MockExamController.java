package com.bandup.modules.practice.mockexam.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.practice.attempt.dto.request.SaveAnswersRequest;
import com.bandup.modules.practice.mockexam.dto.request.FinishSkillRequest;
import com.bandup.modules.practice.mockexam.dto.request.StartMockExamRequest;
import com.bandup.modules.practice.mockexam.dto.response.MockExamAudioResponse;
import com.bandup.modules.practice.mockexam.dto.response.MockExamLobbyResponse;
import com.bandup.modules.practice.mockexam.dto.response.MockExamPaperResponse;
import com.bandup.modules.practice.mockexam.dto.response.MockExamResponse;
import com.bandup.modules.practice.mockexam.service.MockExamService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
@RequestMapping(path = ApiConfiguration.V1 + "/mock-exams", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated()")
@Tag(
        name = "Mock exams",
        description = "Take a whole test under exam conditions. The server keeps the time.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class MockExamController {
    MockExamService exams;

    @GetMapping("/tests/{testId}")
    @Operation(
            summary = "Look at a test before the exam",
            description =
                    "Its papers and their times, and whether the learner knows the test. Starts nothing.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "What waits in the exam"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown or unpublished test"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TEST_NOT_OPEN or TEST_NOT_FULL")
    })
    public ApiResponse<MockExamLobbyResponse> lobby(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID testId) {
        return ApiResponse.ok(exams.lobby(actor.id(), testId));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Start a mock exam",
            description =
                    "Takes the whole test. The clock of the first paper starts now, and only the server keeps it. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The exam with its first paper open"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown or unpublished test"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TEST_NOT_OPEN, TEST_NOT_FULL or EXAM_ALREADY_RUNNING"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Started too many exams")
    })
    public ApiResponse<MockExamResponse> start(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody StartMockExamRequest request) {
        return ApiResponse.ok(exams.start(actor.id(), request.testId()));
    }

    @GetMapping("/current")
    @Operation(
            summary = "Find my running exam",
            description = "data is null when no exam is running.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The running exam, or null"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session")
    })
    public ApiResponse<MockExamResponse> current(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(exams.current(actor.id()).orElse(null));
    }

    @GetMapping("/{examId}")
    @Operation(
            summary = "Read my exam",
            description =
                    "Where it stands now, with the saved answers of the open paper. Papers whose time is over are closed first.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The exam"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown exam, or not yours")
    })
    public ApiResponse<MockExamResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID examId) {
        return ApiResponse.ok(exams.get(actor.id(), examId));
    }

    @GetMapping("/{examId}/paper")
    @Operation(
            summary = "Read the open paper",
            description =
                    "The questions of the open skill only, without answers and without links to recordings.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The questions"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown exam, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "EXAM_ON_BREAK or EXAM_CLOSED")
    })
    public ApiResponse<MockExamPaperResponse> paper(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID examId) {
        return ApiResponse.ok(exams.paper(actor.id(), examId));
    }

    @PostMapping("/{examId}/audio/{mediaId}")
    @Operation(
            summary = "Play a recording",
            description =
                    "The first call starts it. Later calls tell where it is by now, so nobody hears it from the start again. Recordings play in order, and one that was followed by another is gone. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The recording and when it was started"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown exam or recording, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "AUDIO_NOT_YET, AUDIO_PASSED, EXAM_TIME_UP, EXAM_ON_BREAK or EXAM_CLOSED")
    })
    public ApiResponse<MockExamAudioResponse> play(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID examId,
            @PathVariable UUID mediaId) {
        return ApiResponse.ok(exams.play(actor.id(), examId, mediaId));
    }

    @PutMapping("/{examId}/answers")
    @Operation(
            summary = "Save answers of the open paper",
            description =
                    "Replaces the answers that are sent and keeps the others. Refused from the deadline on. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The exam with everything saved so far"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body, or a question of another part"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown exam, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "EXAM_TIME_UP, EXAM_ON_BREAK or EXAM_CLOSED")
    })
    public ApiResponse<MockExamResponse> save(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID examId,
            @Valid @RequestBody SaveAnswersRequest request) {
        return ApiResponse.ok(exams.save(actor.id(), examId, request));
    }

    @PostMapping("/{examId}/finish")
    @Operation(
            summary = "Hand in one paper",
            description =
                    "Saves the last answers and closes the paper for good, in one step. Accepted until five seconds after the deadline, for slow networks. Doing it again changes nothing. After writing the exam is graded. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The exam, now on break or handed in"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid body, or a question of another part"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown exam, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "EXAM_PART_CLOSED, EXAM_ON_BREAK or EXAM_CLOSED")
    })
    public ApiResponse<MockExamResponse> finish(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID examId,
            @Valid @RequestBody FinishSkillRequest request) {
        return ApiResponse.ok(exams.finish(actor.id(), examId, request));
    }

    @PostMapping("/{examId}/continue")
    @Operation(
            summary = "End the break",
            description =
                    "Opens the next paper before the break is over. Changes nothing outside a break. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The exam"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown exam, or not yours")
    })
    public ApiResponse<MockExamResponse> goOn(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID examId) {
        return ApiResponse.ok(exams.goOn(actor.id(), examId));
    }

    @PostMapping("/{examId}/abandon")
    @Operation(
            summary = "Give up my exam",
            description = "It stays in the history without a score. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The abandoned exam"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown exam, or not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "EXAM_CLOSED")
    })
    public ApiResponse<MockExamResponse> abandon(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID examId) {
        return ApiResponse.ok(exams.abandon(actor.id(), examId));
    }
}
