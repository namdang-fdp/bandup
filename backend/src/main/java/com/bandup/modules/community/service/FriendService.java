package com.bandup.modules.community.service;

import com.bandup.modules.community.dto.response.FriendResponse;

import java.util.List;
import java.util.UUID;

/**
 * Hidden, locked, deleted and unknown learners, and those who blocked the actor, all look the same:
 * lists leave them out, and what needs one of them fails as not found.
 */
public interface FriendService {
    /** Friends first, then requests in both directions, then blocked learners. */
    List<FriendResponse> list(UUID actorId);

    /** Only for learners who can be found themselves. */
    List<FriendResponse> search(UUID actorId, String text);

    FriendResponse get(UUID actorId, UUID otherId);

    /** Makes them friends when the other one asked before. */
    FriendResponse request(UUID actorId, UUID otherId);

    FriendResponse accept(UUID actorId, UUID otherId);

    /** Ends a friendship, takes a request back or declines one. Succeeds without any. */
    void remove(UUID actorId, UUID otherId);

    /** Succeeds for anybody, so it tells nothing about who exists. */
    void block(UUID actorId, UUID otherId);

    void unblock(UUID actorId, UUID otherId);
}
