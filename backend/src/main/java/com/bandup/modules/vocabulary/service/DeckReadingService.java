package com.bandup.modules.vocabulary.service;

import com.bandup.modules.vocabulary.dto.request.LinkDeckRequest;
import com.bandup.modules.vocabulary.dto.response.DeckReadingResponse;

import java.util.UUID;

/** Which part of which test the words of a deck come from. */
public interface DeckReadingService {
    /** Null for a deck without a part, or once its test is gone. */
    DeckReadingResponse reading(UUID actorId, UUID testId, String partCode);

    /** False for a test nobody can see, and a part it does not have. */
    boolean exists(UUID testId, String partCode);

    /**
     * What a reviewer decides holds for the deck, the copy in the library, and copies learners
     * saved. The job never changes it.
     */
    void choose(UUID deckId, LinkDeckRequest request);

    /** Links decks about a passage that name it in their source. Safe to repeat. */
    void linkAll();
}
