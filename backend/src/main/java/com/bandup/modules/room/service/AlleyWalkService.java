package com.bandup.modules.room.service;

import com.bandup.modules.room.dto.request.WalkRequest;

import java.util.UUID;

/**
 * Where everybody in the alleys is. Only in the memory of this process: never in the database and
 * never in a log.
 */
public interface AlleyWalkService {
    /** An impossible step is dropped without a word. */
    void move(UUID userId, UUID roomId, WalkRequest to);

    /** Sends a page everybody it may see. Before it asks, it hears nothing. */
    void look(UUID userId, UUID roomId);

    /** They left the alley. */
    void leave(UUID userId, UUID roomId);

    /** A block: from now on neither sees the other. */
    void separate(UUID userId, UUID otherId);

    /** Metres between two people, endless when nobody knows or a wall is between them. */
    double apart(UUID roomId, UUID userId, UUID otherId);

    /** Tells every alley who moved since the last time, in one frame. */
    void tick();
}
