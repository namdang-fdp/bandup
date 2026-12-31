package com.bandup.modules.vocabulary.service;

import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.vocabulary.entity.VocabItem;
import com.bandup.modules.vocabulary.entity.WordSound;
import com.bandup.modules.vocabulary.policy.WordSoundPolicy;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** The files that read the words of public decks aloud. */
public interface WordSoundService {
    /** Where the file of a request is, and of a word that is served. */
    static String keyOf(UUID id) {
        return ObjectStorage.keyOf("word-sounds", id);
    }

    /**
     * @param text to read, as a card writes it
     */
    record Wanted(WordSound.Key key, String text) {}

    /** The files of these cards, whoever owns them. One query. */
    WordSoundPolicy.Files of(Collection<VocabItem> items);

    /** Words of published decks without a file of this voice, those tried least first. */
    List<Wanted> wanted(String voice, int most);

    /**
     * Holds the word for one request.
     *
     * @return the id of that request and of its file; empty when somebody else was faster
     */
    Optional<UUID> claim(WordSound.Key key, String voice, Instant now);

    /** The file of the request is in storage. */
    void made(UUID requestId);

    /** The voice was not asked, so this was no try. */
    void release(UUID requestId);

    /**
     * @param refused the same request would be refused again
     */
    void gaveNothing(UUID requestId, boolean refused);

    /**
     * The bytes of a file that is served.
     *
     * @param address of who asks, or null
     */
    byte[] file(UUID soundId, String address);
}
