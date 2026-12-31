package com.bandup.modules.vocabulary.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.vocabulary.enumType.DeckKind;
import com.bandup.modules.vocabulary.enumType.DeckShelf;
import com.bandup.modules.vocabulary.enumType.DeckTopic;
import com.bandup.modules.vocabulary.enumType.SubmissionStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * A deck as it was when its owner asked to share it. Only its status changes. The database deletes
 * its cards along with it.
 */
@Entity
@Table(schema = "vocabulary", name = "deck_submission")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DeckSubmission extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "deck_id")
    private Deck deck;

    /** The first time the deck was submitted is 1. */
    private int number;

    @Enumerated(EnumType.STRING)
    private SubmissionStatus status = SubmissionStatus.IN_REVIEW;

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
    private UUID testId;

    private String partCode;

    private String coverObjectKey;
    private int itemCount;

    /** The word of the first card. */
    private String coverTerm;

    private Instant publishedAt;

    public DeckSubmission(Deck deck, int number, List<VocabItem> items) {
        this.deck = deck;
        this.number = number;
        title = deck.getTitle();
        description = deck.getDescription();
        kind = deck.getKind();
        topic = deck.getTopic();
        shelf = deck.getShelf();
        source = deck.getSource();
        link(deck.getTestId(), deck.getPartCode());
        coverObjectKey = deck.getCoverObjectKey();
        itemCount = items.size();
        coverTerm = items.getFirst().getTerm();
    }

    public final void link(UUID testId, String partCode) {
        this.testId = testId;
        this.partCode = partCode;
    }

    public void publish() {
        status = SubmissionStatus.PUBLISHED;
        publishedAt = Instant.now();
    }

    public void archive() {
        status = SubmissionStatus.ARCHIVED;
    }
}
