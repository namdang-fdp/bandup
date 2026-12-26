package com.bandup.modules.content.lesson.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.content.catalog.dto.response.UploadResponse;
import com.bandup.modules.content.lesson.dto.request.CreateLessonRequest;
import com.bandup.modules.content.lesson.dto.request.CreateLessonUploadRequest;
import com.bandup.modules.content.lesson.dto.request.ListLessonsRequest;
import com.bandup.modules.content.lesson.dto.request.UpdateLessonRequest;
import com.bandup.modules.content.lesson.dto.response.LessonResponse;
import com.bandup.modules.content.lesson.service.LessonService;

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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/admin/lessons", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('content:review')")
@Tag(
        name = "Admin lessons",
        description =
                "Short videos and recordings to practise sentence by sentence. Needs content:review; publishing and archiving need content:publish.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AdminLessonController {
    LessonService lessons;

    @GetMapping
    @Operation(
            summary = "List lessons",
            description = "Newest first. meta holds page, size, total.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of lessons"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid filter, page or size"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<List<LessonResponse>> list(
            @Valid @ModelAttribute @ParameterObject ListLessonsRequest request) {
        var found = lessons.list(request);
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }

    @PostMapping("/uploads")
    @Operation(
            summary = "Prepare a file upload",
            description =
                    "Returns a form, valid for 10 minutes, that posts one file straight to storage. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Signed form"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Unsupported kind or content type"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<UploadResponse> createUpload(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody CreateLessonUploadRequest request) {
        return ApiResponse.ok(lessons.createUpload(actor.id(), false, request));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Add a lesson",
            description =
                    "Stores the uploaded files and the details as a draft. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The draft"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid field or upload key"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description =
                        "Missing permission, a file of someone else, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "The file was never uploaded"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<LessonResponse> create(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody CreateLessonRequest request) {
        return ApiResponse.ok(lessons.create(actor.id(), request));
    }

    @GetMapping("/{lessonId}")
    @Operation(summary = "Read a lesson", description = "In any status, with a link to its file.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The lesson"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown lesson"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<LessonResponse> read(@PathVariable UUID lessonId) {
        return ApiResponse.ok(lessons.get(lessonId));
    }

    @PutMapping("/{lessonId}")
    @Operation(
            summary = "Change a lesson",
            description =
                    "Everything but its files. A published lesson must be archived first. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The lesson"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "Invalid field"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown lesson"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "LESSON_PUBLISHED or LESSON_DRAFTING"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<LessonResponse> update(
            @PathVariable UUID lessonId, @Valid @RequestBody UpdateLessonRequest request) {
        return ApiResponse.ok(lessons.update(lessonId, request));
    }

    @PostMapping("/{lessonId}/transcript-draft")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            summary = "Draft the transcript",
            description =
                    "A machine writes down what it hears and replaces the transcript. Read the lesson again until transcriptStatus is no longer DRAFTING. A person must check the text. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "202",
                description = "The lesson, now DRAFTING"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown lesson"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "LESSON_PUBLISHED or LESSON_DRAFTING"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "DRAFTING_UNAVAILABLE or STORAGE_UNAVAILABLE")
    })
    public ApiResponse<LessonResponse> draftTranscript(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID lessonId) {
        return ApiResponse.ok(lessons.draftTranscript(actor.id(), lessonId));
    }

    @PostMapping("/{lessonId}/publish")
    @PreAuthorize("hasAuthority('content:publish')")
    @Operation(
            summary = "Publish a lesson",
            description =
                    "A draft or an archived lesson. One that waits for a review needs the reviewRevision that was read. Learners see it within about five minutes. Your own lessons are allowed. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The lesson"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown lesson"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "LESSON_PUBLISHED, LESSON_CHANGED, LESSON_DRAFTING or LESSON_INCOMPLETE"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<LessonResponse> publish(
            @PathVariable UUID lessonId, @RequestParam(required = false) UUID revision) {
        return ApiResponse.ok(lessons.publish(lessonId, revision));
    }

    @PostMapping("/{lessonId}/archive")
    @PreAuthorize("hasAuthority('content:publish')")
    @Operation(
            summary = "Take a lesson down",
            description =
                    "Learners can no longer open it; their results stay. Archiving twice changes nothing. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The lesson"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Unknown lesson"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "LESSON_DRAFTING"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<LessonResponse> archive(@PathVariable UUID lessonId) {
        return ApiResponse.ok(lessons.archive(lessonId));
    }
}
