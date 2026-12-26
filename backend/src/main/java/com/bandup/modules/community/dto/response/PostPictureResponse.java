package com.bandup.modules.community.dto.response;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** The size lets a page keep the place free while the picture loads. */
public record PostPictureResponse(
        UUID id,
        @Schema(
                        description =
                                "In a public article a lasting address of this API. For authors and reviewers a link that works for an hour.")
                String url,
        int width,
        int height) {}
