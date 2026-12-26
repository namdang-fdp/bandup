package com.bandup.modules.community.service;

import com.bandup.modules.community.dto.request.ListPageRequest;
import com.bandup.modules.community.dto.response.PostForMeResponse;
import com.bandup.modules.community.dto.response.PostStatsResponse;
import com.bandup.modules.community.dto.response.PostSummaryResponse;
import com.bandup.modules.community.enumType.ReactionType;

import org.springframework.data.domain.Page;

import java.util.UUID;

/** What readers do with public articles. NOT_FOUND for one that is not public. */
public interface PostFeedbackService {
    PostForMeResponse forMe(UUID actorId, UUID postId);

    /** Replaces the reaction from before. */
    void react(UUID actorId, UUID postId, ReactionType type);

    void removeReaction(UUID actorId, UUID postId);

    void save(UUID actorId, UUID postId);

    void removeSaved(UUID actorId, UUID postId);

    Page<PostSummaryResponse> listSaved(UUID actorId, ListPageRequest request);

    /** NOT_FOUND unless the actor wrote it. */
    PostStatsResponse stats(UUID actorId, UUID postId);
}
