package com.bandup.modules.vocabulary.entity;

import java.util.UUID;

/** How many words a deck holds. */
public record DeckCount(UUID deckId, long items) {}
