package com.bandup.modules.vocabulary.entity;

import java.util.UUID;

/** A shared deck that has some of the words asked for. */
public record DeckCopy(UUID deckId, String title, long same) {}
