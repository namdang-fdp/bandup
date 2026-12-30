package com.bandup.modules.vocabulary.entity;

import java.util.UUID;

/** The newest deck somebody saved from a shared one. */
public record SavedDeck(UUID sharedId, UUID deckId) {}
