package com.bandup.modules.community.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.AdminAccess;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.community.dto.request.ListMyPostsRequest;
import com.bandup.modules.community.dto.request.PostNoteRequest;
import com.bandup.modules.community.dto.request.PublishPostRequest;
import com.bandup.modules.community.dto.request.SaveTagRequest;
import com.bandup.modules.community.dto.request.SwitchRequest;
import com.bandup.modules.community.dto.response.MyPostResponse;
import com.bandup.modules.community.dto.response.PostDraftResponse;
import com.bandup.modules.community.dto.response.TagResponse;
import com.bandup.modules.community.service.PostReviewService;
import com.bandup.modules.community.service.PostService;
import com.bandup.modules.community.service.TagService;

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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/admin/blog", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('blog:review')")
@Tag(name = "Blog review", description = "Decide what is public. Needs blog:review.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AdminBlogController {
    PostService posts;
    PostReviewService reviews;
    TagService tags;

    @GetMapping("/posts")
    @Operation(
            summary = "List submitted, public and removed articles",
            description = "What waits longest comes first, then the last changed.")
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
            @Valid @ModelAttribute @ParameterObject ListMyPostsRequest request) {
        var page = posts.listSubmitted(request);
        return ApiResponse.ok(
                page.getContent(),
                new PageResponse(page.getNumber(), page.getSize(), page.getTotalElements()));
    }

    @GetMapping("/posts/{postId}")
    @Operation(
            summary = "Read a submitted article",
            description = "The author's copy and its history.")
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
                description = "Never submitted or never existed")
    })
    public ApiResponse<PostDraftResponse> read(@PathVariable UUID postId) {
        return ApiResponse.ok(posts.getSubmitted(postId));
    }

    @PostMapping("/posts/{postId}/publish")
    @Operation(
            summary = "Publish an article",
            description =
                    "Everyone reads this version at once. Only administrators publish their own. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Public"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Never submitted or never existed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description =
                        "POST_NOT_EDITABLE: not in review. POST_OUTDATED: a newer submission exists. OWN_POST: you wrote it")
    })
    public ApiResponse<PostDraftResponse> publish(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId,
            @Valid @RequestBody PublishPostRequest request) {
        return ApiResponse.ok(
                reviews.publish(actor.id(), admin(actor), postId, request.submissionId(), null));
    }

    @PostMapping("/posts/{postId}/return")
    @Operation(
            summary = "Return an article to its author",
            description =
                    "With a note. A public version stays public. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Returned"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "The note is missing"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Never submitted or never existed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "POST_NOT_EDITABLE or OWN_POST")
    })
    public ApiResponse<Void> sendBack(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId,
            @Valid @RequestBody PostNoteRequest request) {
        reviews.sendBack(actor.id(), admin(actor), postId, null, request.note(), null);
        return ApiResponse.ok(null);
    }

    @PostMapping("/posts/{postId}/remove")
    @Operation(
            summary = "Take a public article down",
            description =
                    "With a note for the author, who may change it and submit it again. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Not public any more"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "The note is missing"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Never submitted or never existed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "POST_NOT_EDITABLE: not public. OWN_POST")
    })
    public ApiResponse<PostDraftResponse> remove(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID postId,
            @Valid @RequestBody PostNoteRequest request) {
        return ApiResponse.ok(
                reviews.remove(actor.id(), admin(actor), postId, request.note(), null));
    }

    @PutMapping("/posts/{postId}/featured")
    @Operation(
            summary = "Feature an article or stop it",
            description = "At most three at a time. Needs Origin and X-XSRF-TOKEN.")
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
                description = "Never submitted or never existed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TOO_MANY_FEATURED, or POST_NOT_EDITABLE: not public")
    })
    public ApiResponse<PostDraftResponse> setFeatured(
            @PathVariable UUID postId, @Valid @RequestBody SwitchRequest request) {
        return ApiResponse.ok(reviews.setFeatured(postId, request.on()));
    }

    @PutMapping("/posts/{postId}/comments-locked")
    @Operation(
            summary = "Lock or unlock the comments of an article",
            description = "Comments stay readable. Needs Origin and X-XSRF-TOKEN.")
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
                description = "Never submitted or never existed"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "POST_NOT_EDITABLE: not public")
    })
    public ApiResponse<PostDraftResponse> setCommentsLocked(
            @PathVariable UUID postId, @Valid @RequestBody SwitchRequest request) {
        return ApiResponse.ok(reviews.setCommentsLocked(postId, request.on()));
    }

    @PostMapping("/tags")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Add a tag", description = "Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "201",
                description = "The tag"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TAG_EXISTS")
    })
    public ApiResponse<TagResponse> createTag(@Valid @RequestBody SaveTagRequest request) {
        return ApiResponse.ok(tags.create(request.name()));
    }

    @PutMapping("/tags/{tagId}")
    @Operation(
            summary = "Rename a tag",
            description = "Its address stays. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The tag"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No such tag"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "409",
                description = "TAG_EXISTS")
    })
    public ApiResponse<TagResponse> renameTag(
            @PathVariable UUID tagId, @Valid @RequestBody SaveTagRequest request) {
        return ApiResponse.ok(tags.rename(tagId, request.name()));
    }

    @DeleteMapping("/tags/{tagId}")
    @Operation(
            summary = "Delete a tag",
            description = "Articles lose it. Needs Origin and X-XSRF-TOKEN.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Gone, also when there was none"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Invalid session"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing permission, wrong Origin or CSRF token")
    })
    public ApiResponse<Void> deleteTag(@PathVariable UUID tagId) {
        tags.delete(tagId);
        return ApiResponse.ok(null);
    }

    private static boolean admin(Principal actor) {
        return actor.adminAccess() == AdminAccess.GRANTED;
    }
}
