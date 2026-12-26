package com.bandup.modules.community.dto.response;

import com.bandup.modules.community.enumType.PostProblem;
import com.bandup.modules.community.enumType.PostStatus;
import com.bandup.modules.community.enumType.PostVisibility;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** The author's copy, for the author and for reviewers. */
public record PostDraftResponse(
        UUID id,
        UUID authorId,
        String authorName,
        String title,
        RichNodeResponse content,
        List<UUID> tagIds,
        @Schema(types = {"string", "null"}) UUID coverImageId,
        PostVisibility visibility,
        PostStatus status,
        @Schema(description = "Send it back with the next save") int editVersion,
        @Schema(description = "Whether everyone can read a version of it now") boolean published,
        @Schema(types = {"string", "null"}) String slug,
        boolean featured,
        boolean commentsLocked,
        @Schema(description = "All pictures of the article, also unused ones")
                List<PostPictureResponse> pictures,
        @Schema(description = "What keeps it from being submitted; empty when ready")
                List<PostProblem> problems,
        List<PostStepResponse> steps,
        Instant updatedAt) {}
