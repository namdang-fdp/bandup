package com.bandup.modules.vocabulary.entity;

/** What a card in the library says about a word. All but the first two may be null. */
public record SharedMeaning(String term, String meaningVi, String partOfSpeech, String ipa) {}
