package com.bandup.modules.practice.listening.service;

import com.bandup.modules.practice.listening.entity.ClipPreparation;
import com.bandup.modules.practice.listening.entity.PreparationWork;

import java.util.Collection;
import java.util.Optional;
import java.util.UUID;

/** Keeps the clips like content has them, and has them prepared by ai-service. For jobs only. */
public interface ClipService {
    /** Reads what is new or changed in content and closes what is gone. Repeating it is free. */
    void compareWithContent();

    /**
     * These tests and lessons no longer exist. Their clips keep only the id, for the results of
     * everybody who practised with them.
     */
    void empty(Collection<UUID> sourceIds);

    /** Has the waiting clips prepared, when AI is there. Repeating it makes no second job. */
    void enqueueWaiting();

    /** Empty once the clip is prepared, closed, or has other sentences. */
    Optional<PreparationWork> prepare(UUID clipId, UUID preparationId);

    /** Stores the answer unless the clip has other sentences by now. */
    void finish(UUID clipId, UUID preparationId, ClipPreparation answer);

    /** The clip stays without times. */
    void giveUp(UUID clipId, UUID preparationId);
}
