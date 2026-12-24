package com.bandup.modules.vocabulary.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.vocabulary.enumType.ReviewDirection;
import com.bandup.modules.vocabulary.enumType.ReviewStatus;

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
import java.util.UUID;

/** How well the owner knows one direction of a word. Exists from the moment the word is added. */
@Entity
@Table(schema = "vocabulary", name = "review_state")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ReviewState extends BaseEntity {
    private UUID userId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "vocab_item_id")
    private VocabItem item;

    @Enumerated(EnumType.STRING)
    private ReviewDirection direction;

    @Enumerated(EnumType.STRING)
    private ReviewStatus state = ReviewStatus.NEW;

    // shortcut: no schedule yet, every word is due at once; E1 replays review_log to set real
    // dates.
    private Instant dueAt;

    private int reps;
    private int lapses;
    private Instant lastReviewedAt;

    ReviewState(VocabItem item, ReviewDirection direction) {
        this.userId = item.getOwnerId();
        this.item = item;
        this.direction = direction;
        this.dueAt = Instant.now();
    }

    public void moveTo(ReviewStatus next, Instant answeredAt) {
        if (state == ReviewStatus.REVIEW && next == ReviewStatus.RELEARNING) lapses++;
        reps++;
        state = next;
        lastReviewedAt = answeredAt;
        dueAt = answeredAt;
    }
}
