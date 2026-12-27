package com.bandup.modules.vocabulary.dto.response;

import java.util.List;
import java.util.UUID;

/**
 * @param unknown the words no deck has, as they were asked for
 */
public record KnownTermsResponse(List<Known> known, List<String> unknown) {
    /**
     * @param decks at most three, own ones first
     */
    public record Known(String term, List<Place> decks) {}

    /**
     * @param own false for a deck of the shared library
     */
    public record Place(UUID deckId, String title, String meaningVi, boolean own) {}
}
