package com.bandup.modules.vocabulary.event;

import java.time.Instant;
import java.util.UUID;

/**
 * A reviewer let a deck into the library. Says nowhere who decided.
 *
 * @param id the step in the review history, the same in every copy of this event
 * @param byOwner the owner did it to a deck of their own
 * @param packageId when a reviewer decided about a whole package at once; null for a single deck
 */
public record DeckPublishedEvent(
        UUID id,
        UUID deckId,
        UUID ownerId,
        String title,
        boolean byOwner,
        Instant publishedAt,
        UUID packageId) {}
