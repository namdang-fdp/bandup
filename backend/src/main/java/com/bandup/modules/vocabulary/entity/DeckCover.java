package com.bandup.modules.vocabulary.entity;

import java.util.UUID;

/** The word a deck shows on its cover. */
public record DeckCover(UUID deckId, String term) {}
