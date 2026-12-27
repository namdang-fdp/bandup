package com.bandup.modules.vocabulary.entity;

import java.util.UUID;

/** A card with a word somebody asked for, and the deck it is in. */
public record KnownCard(String term, String meaningVi, UUID deckId, String title) {}
