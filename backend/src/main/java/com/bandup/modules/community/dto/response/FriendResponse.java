package com.bandup.modules.community.dto.response;

import com.bandup.modules.community.enumType.FriendRelation;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Another learner and what they are to the reader. */
public record FriendResponse(
        UUID id,
        String displayName,
        String handle,
        @Schema(
                        types = {"string", "null"},
                        description = "Works for five minutes; null without a picture")
                String avatarUrl,
        @Schema(description = "A declined request stays SENT for the learner who sent it")
                FriendRelation relation) {}
