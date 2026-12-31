package com.bandup.modules.vocabulary.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.vocabulary.enumType.DeckKind;
import com.bandup.modules.vocabulary.enumType.DeckShelf;
import com.bandup.modules.vocabulary.enumType.DeckTopic;
import com.bandup.modules.vocabulary.enumType.DeckVisibility;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

/** Has no list of its words: the database deletes them along with the deck. */
@Entity
@Table(schema = "vocabulary", name = "deck")
@Getter
@Setter
public class Deck extends BaseEntity {
    private UUID ownerId;
    private String title;
    private String description;

    /** What the author says of it; each may be null. */
    @Enumerated(EnumType.STRING)
    private DeckKind kind;

    @Enumerated(EnumType.STRING)
    private DeckTopic topic;

    /** Null for a deck that has no place of its own in the library. */
    @Enumerated(EnumType.STRING)
    private DeckShelf shelf;

    /** Where the words come from. Learners see it inside the deck, not in lists. */
    private String source;

    /** The part of a test the words come from, in the content module. Both or neither. */
    @Setter(AccessLevel.NONE)
    private UUID testId;

    @Setter(AccessLevel.NONE)
    private String partCode;

    /** A person said which part it is, or that there is none, so the job must not. */
    @Setter(AccessLevel.NONE)
    private boolean readingChosen;

    /** Holds what its owner saved while reading. One for each owner. */
    @Setter(AccessLevel.NONE)
    private boolean savedWords;

    /** The shared deck it was saved from; null for any other, and once that one is deleted. */
    private UUID copiedFrom;

    /** The item of a package it came in; null for a deck made on the web. */
    private UUID intakeItemId;

    /** PUBLIC while learners see a copy of it, see {@link DeckSubmission}. */
    @Enumerated(EnumType.STRING)
    private DeckVisibility visibility = DeckVisibility.PRIVATE;

    /** Copies and submissions of a deck name the same file. */
    private String coverObjectKey;

    /** The owner's fastest matching game; null before the first. */
    private Integer matchBestMs;

    public void link(UUID testId, String partCode) {
        this.testId = testId;
        this.partCode = partCode;
    }

    /** Remembers that a person decided. */
    public void choose(UUID testId, String partCode) {
        link(testId, partCode);
        readingChosen = true;
    }
}
