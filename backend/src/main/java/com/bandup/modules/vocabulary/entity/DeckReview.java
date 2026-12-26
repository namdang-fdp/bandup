package com.bandup.modules.vocabulary.entity;

import com.bandup.modules.vocabulary.enumType.DeckReviewAction;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

/** One step on a deck's way into the library. Rows are only ever added. */
@Entity
@Table(schema = "vocabulary", name = "deck_review")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DeckReview {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID deckId;

    @Enumerated(EnumType.STRING)
    private DeckReviewAction action;

    private UUID actorId;
    private String note;

    @CreationTimestamp
    @Column(updatable = false)
    private Instant createdAt;

    public DeckReview(UUID deckId, DeckReviewAction action, UUID actorId, String note) {
        this.deckId = deckId;
        this.action = action;
        this.actorId = actorId;
        this.note = note;
    }
}
