package com.bandup.modules.community.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.modules.community.dto.request.ListPostsRequest;
import com.bandup.modules.community.dto.response.PostAddressResponse;
import com.bandup.modules.community.dto.response.PostResponse;
import com.bandup.modules.community.dto.response.PostSummaryResponse;
import com.bandup.modules.community.dto.response.TagResponse;
import com.bandup.modules.community.service.BlogService;
import com.bandup.modules.community.service.PostPictureService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/blog", version = ApiConfiguration.VERSION)
@PreAuthorize("permitAll()")
@Tag(
        name = "Blog",
        description =
                "Public articles. Everyone may read them, signed in or not, and gets the same answer.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class BlogController {
    /** Shorter than the link lives, so a remembered redirect always leads to a working one. */
    private static final Duration REDIRECT_AGE = Duration.ofMinutes(5);

    BlogService blog;
    PostPictureService pictures;

    @GetMapping("/posts")
    @Operation(summary = "List public articles", description = "Newest first. Filters add up.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "One page of articles"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_REQUEST")
    })
    public ApiResponse<List<PostSummaryResponse>> list(
            @Valid @ModelAttribute @ParameterObject ListPostsRequest request) {
        var page = blog.list(request);
        return ApiResponse.ok(
                page.getContent(),
                new PageResponse(page.getNumber(), page.getSize(), page.getTotalElements()));
    }

    @GetMapping("/posts/{slug}")
    @Operation(
            summary = "Read a public article",
            description =
                    "An address the article had before finds it too; then summary.slug differs from the one in the request.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The article"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "Private, a draft, taken down or never existed")
    })
    public ApiResponse<PostResponse> read(@PathVariable String slug) {
        return ApiResponse.ok(blog.get(slug));
    }

    @GetMapping("/tags")
    @Operation(summary = "List tags", description = "The most used first.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "All tags")
    })
    public ApiResponse<List<TagResponse>> tags() {
        return ApiResponse.ok(blog.tags());
    }

    @GetMapping("/sitemap")
    @Operation(
            summary = "List the addresses of public articles",
            description = "The newest 5,000, for the sitemap.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Addresses")
    })
    public ApiResponse<List<PostAddressResponse>> addresses() {
        return ApiResponse.ok(blog.addresses());
    }

    @GetMapping("/images/{imageId}")
    @Operation(
            summary = "Open a picture of a public article",
            description = "A lasting address. Redirects to a link that works for 15 minutes.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "302",
                description = "Where the file is"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No public article shows it")
    })
    public ResponseEntity<Void> image(@PathVariable UUID imageId) {
        return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create(pictures.publicLink(imageId)))
                .cacheControl(CacheControl.maxAge(REDIRECT_AGE).cachePublic())
                .build();
    }
}
