package com.bandup.modules.room.service;

import com.bandup.modules.room.dto.request.WalkRequest;
import com.bandup.modules.room.enumType.AlleyGesture;

import java.util.UUID;

/**
 * Where everybody in the alleys is. Only in the memory of this process: never in the database and
 * never in a log.
 */
public interface AlleyWalkService {
    /** An impossible step is dropped without a word. */
    void move(UUID userId, UUID roomId, WalkRequest to);

    /**
     * For a page without the 3D scene: finds a place by the well. They hear where with the others.
     */
    void sit(UUID userId, UUID roomId);

    /** Sends a page everybody it may see. Before it asks, it hears nothing. */
    void look(UUID userId, UUID roomId);

    /** They left the alley. */
    void leave(UUID userId, UUID roomId);

    /** A block: from now on neither sees the other. */
    void separate(UUID userId, UUID otherId);

    /**
     * Metres between two people for each other's voices, endless through the café's wall. Null
     * until both have said where they are, as after a restart.
     */
    Double apart(UUID roomId, UUID userId, UUID otherId);

    /** Everybody who may see them sees it. Too soon after the last one it is dropped. */
    void gesture(UUID userId, UUID roomId, AlleyGesture gesture);

    /** Tells every alley who moved since the last time, in one frame. */
    void tick();
}
