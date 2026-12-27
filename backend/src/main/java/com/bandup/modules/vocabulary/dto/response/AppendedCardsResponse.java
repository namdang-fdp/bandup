package com.bandup.modules.vocabulary.dto.response;

/**
 * @param skipped cards the deck had already, with the same word and the same meaning
 * @param total how many cards the deck has now
 */
public record AppendedCardsResponse(int added, int skipped, int total) {}
