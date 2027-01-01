package com.bandup.modules.practice.listening.service;

import com.bandup.modules.practice.listening.entity.ClipPreparation;
import com.bandup.modules.practice.listening.entity.ClipTranslation;
import com.bandup.modules.practice.listening.entity.PreparationWork;
import com.bandup.modules.practice.listening.entity.TranslationWork;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Keeps the clips like content has them, and has them prepared by ai-service. For jobs only. */
public interface ClipService {
    /** Reads what is new or changed in content and closes what is gone. Repeating it is free. */
    void compareWithContent();

    /** Reads one source again, though its version is the same. */
    void reread(UUID sourceId);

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

    /**
     * Has the missing translations of prepared clips made, when AI is there. Shadowing may be off,
     * as dictation shows them too. Repeating it makes no second job.
     */
    void enqueueUntranslated();

    /** Nothing once the clip is translated, closed, in another round, or has other sentences. */
    List<TranslationWork> untranslated(UUID clipId, UUID preparationId, int tries);

    /**
     * Stores the answer unless the clip has other sentences by now. Never replaces a translation.
     *
     * @return whether the rest of the clip is still wanted
     */
    boolean translated(
            UUID clipId, UUID preparationId, TranslationWork work, ClipTranslation answer);

    /** Counts the round when sentences are still missing. After the last one nobody asks again. */
    void endRound(UUID clipId, UUID preparationId, int tries);
}
