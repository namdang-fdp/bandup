package com.bandup.modules.community.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.community.dto.request.AddPostPictureRequest;
import com.bandup.modules.community.dto.request.ListMyPostsRequest;
import com.bandup.modules.community.dto.request.SavePostRequest;
import com.bandup.modules.community.dto.response.MyPostResponse;
import com.bandup.modules.community.dto.response.PostDraftResponse;
import com.bandup.modules.community.dto.response.PostPictureResponse;
import com.bandup.modules.community.dto.response.PostStatsResponse;
import com.bandup.modules.community.dto.response.PostUploadResponse;
import com.bandup.modules.community.service.PostFeedbackService;
import com.bandup.modules.community.service.PostPictureService;
import com.bandup.modules.community.service.PostService;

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
@RequestMapping(path = ApiConfiguration.V1 + "/my/posts", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('blog:write')")
@Tag(
        name = "My articles",
        description =
                "Write articles and submit them. Needs blog:write. Articles of others answer 404.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class MyPostController {
    PostService posts;
    PostPictureService pictures;
    PostFeedbackService feedback;

    @GetMapping
    @Operation(summary = "List own articles", description = "Last changed first.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of articles"),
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
    public ApiResponse<List<MyPostResponse>> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @ModelAttribute @ParameterObject ListMyPostsRequest request) {
        var page = posts.listMine(actor.id(), request);
        return ApiResponse.ok(
                page.getContent(),
                new PageResponse(page.getNumber(), page.getSize(), page.getTotalElements()));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Start an article",
            description =
                    "Answers the empty one from before when nothing was typed into it. At most 20 unpublished articles. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "An empty draft"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TOO_MANY_POSTS")
    })
    public ApiResponse<PostDraftResponse> create(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(posts.create(actor.id()));
    }

    @GetMapping("/{postId}")
    @Operation(
            summary = "Read the own copy of an article",
            description = "With links to its pictures that work for an hour.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The author's copy"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not yours or never existed")
    })
    public ApiResponse<PostDraftResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId) {
        return ApiResponse.ok(posts.get(actor.id(), postId));
    }

    @PutMapping("/{postId}")
    @Operation(
            summary = "Save an article",
            description =
                    "What everyone reads stays until a reviewer publishes the new version; only ONLY_ME takes it back at once. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Saved, with the next editVersion"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description =
                        "INVALID_REQUEST, or CONTENT_REFUSED with details.reason and details.path"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not yours or never existed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "POST_CHANGED: another tab saved. POST_NOT_EDITABLE: it waits for review")
    })
    public ApiResponse<PostDraftResponse> save(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId,
            @Parameter(description = "From the copy this save is based on") @RequestParam
                    int editVersion,
            @Valid @RequestBody SavePostRequest request) {
        return ApiResponse.ok(posts.save(actor.id(), postId, editVersion, request));
    }

    @DeleteMapping("/{postId}")
    @Operation(
            summary = "Delete an article",
            description =
                    "In any state, with its pictures, comments and reactions. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Deleted"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not yours or never existed")
    })
    public ApiResponse<Void> delete(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId) {
        posts.delete(actor.id(), postId);
        return ApiResponse.ok(null);
    }

    @PostMapping("/{postId}/submit")
    @Operation(
            summary = "Submit an article for review",
            description =
                    "Locks it until a reviewer decides or the author withdraws it. At most 3 wait at a time, 10 submissions a day. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "In review"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not yours or never existed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "POST_INCOMPLETE with details.problems, POST_NOT_EDITABLE or TOO_MANY_IN_REVIEW")
    })
    public ApiResponse<PostDraftResponse> submit(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId) {
        return ApiResponse.ok(posts.submit(actor.id(), postId));
    }

    @PostMapping("/{postId}/withdraw")
    @Operation(
            summary = "Take a submitted article back",
            description = "It is a draft again. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "A draft"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not yours or never existed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "POST_NOT_EDITABLE: not in review")
    })
    public ApiResponse<PostDraftResponse> withdraw(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId) {
        return ApiResponse.ok(posts.withdraw(actor.id(), postId));
    }

    @PostMapping("/{postId}/discard")
    @Operation(
            summary = "Drop the changes to a public article",
            description =
                    "The own copy becomes what everyone reads. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Same as the public version"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not yours or never existed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "POST_NOT_EDITABLE: not public, or no changes")
    })
    public ApiResponse<PostDraftResponse> discard(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId) {
        return ApiResponse.ok(posts.discard(actor.id(), postId));
    }

    @GetMapping("/{postId}/stats")
    @Operation(
            summary = "Read the numbers of an own article",
            description = "They never say who read it.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Numbers"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not yours or never existed")
    })
    public ApiResponse<PostStatsResponse> stats(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId) {
        return ApiResponse.ok(feedback.stats(actor.id(), postId));
    }

    @PostMapping("/{postId}/images/uploads")
    @Operation(
            summary = "Get a form to upload a picture",
            description =
                    "JPEG up to 2 MB. The form works for 10 minutes. 30 a day. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Signed form"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Not yours or never existed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "POST_NOT_EDITABLE or TOO_MANY_PICTURES"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<PostUploadResponse> createUpload(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId) {
        return ApiResponse.ok(pictures.createUpload(actor.id(), postId));
    }

    @PostMapping("/{postId}/images")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Add an uploaded picture",
            description =
                    "Drops the place, the time and everything else the camera wrote into the file. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The picture, for an image node or the cover"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description =
                        "PICTURE_REFUSED: no JPEG, incomplete or over 6,000 pixels on one side"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "The upload is not yours"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "The article or the upload does not exist"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "POST_NOT_EDITABLE or TOO_MANY_PICTURES"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "503",
                description = "STORAGE_UNAVAILABLE")
    })
    public ApiResponse<PostPictureResponse> addImage(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId,
            @Valid @RequestBody AddPostPictureRequest request) {
        return ApiResponse.ok(pictures.add(actor.id(), postId, request.uploadKey()));
    }
}
