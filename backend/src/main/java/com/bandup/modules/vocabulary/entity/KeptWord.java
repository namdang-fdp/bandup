package com.bandup.modules.vocabulary.entity;

/**
 * What came of putting a word into the deck of saved words.
 *
 * @param item null when the deck is full
 * @param before the learner had this card already, in any deck
 */
public record KeptWord(VocabItem item, boolean before) {}
