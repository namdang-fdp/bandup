package com.bandup.modules.community.service;

import java.time.Instant;
import java.util.UUID;

public interface PostViewService {
    /**
     * Counts a reader once a day. Says nothing about whether it counted.
     *
     * @param actorId null for a visitor
     * @param address null when it is not known; then a visitor is not counted
     */
    void view(UUID actorId, String address, String browser, UUID postId);

    /** Forgets for good who read what before today. */
    void forget(Instant now);
}
