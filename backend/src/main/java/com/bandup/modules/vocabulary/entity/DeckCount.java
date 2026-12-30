package com.bandup.modules.vocabulary.entity;

import java.time.Instant;
import java.util.UUID;

/**
 * How many words a deck holds and how many of them the owner knows.
 *
 * @param studiedAt the last answer to any of them; null before the first
 */
public record DeckCount(UUID deckId, long items, long known, Instant studiedAt) {}
