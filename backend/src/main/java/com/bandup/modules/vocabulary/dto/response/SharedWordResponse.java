package com.bandup.modules.vocabulary.dto.response;

import java.util.UUID;

/** A word of the library and the deck it is in. */
public record SharedWordResponse(String term, String meaningVi, UUID deckId, String title) {}
