package com.bandup.modules.vocabulary.entity;

import java.util.UUID;

/** How many words a deck holds and how many of them the owner knows. */
public record DeckCount(UUID deckId, long items, long known) {}
