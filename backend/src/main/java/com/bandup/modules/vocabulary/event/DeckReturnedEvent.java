package com.bandup.modules.vocabulary.event;

import java.time.Instant;
import java.util.UUID;

/**
 * A reviewer gave a submitted deck back. Says nowhere who decided.
 *
 * @param id the step in the review history, the same in every copy of this event
 * @param byOwner the owner did it to a deck of their own
 * @param packageId when a reviewer decided about a whole package at once; null for a single deck
 */
public record DeckReturnedEvent(
        UUID id,
        UUID deckId,
        UUID ownerId,
        String title,
        String note,
        boolean byOwner,
        Instant returnedAt,
        UUID packageId) {}
