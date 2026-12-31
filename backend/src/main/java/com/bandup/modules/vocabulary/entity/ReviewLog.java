package com.bandup.modules.vocabulary.entity;

import com.bandup.modules.vocabulary.enumType.ReviewActivity;
import com.bandup.modules.vocabulary.enumType.ReviewRating;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.UuidGenerator;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * One answer and how it was given. Never changed. The id keeps the order in which answers were
 * counted; {@code reviewedAt} is when the learner gave them.
 */
@Entity
@Table(schema = "vocabulary", name = "review_log")
@Getter
@Setter
public class ReviewLog {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "review_state_id")
    private ReviewState reviewState;

    /** Made by the client, so an answer that is sent again counts once. */
    private UUID answerId;

    @Enumerated(EnumType.STRING)
    private ReviewActivity activity;

    @Enumerated(EnumType.STRING)
    private ReviewRating rating;

    /** The word was read aloud, and not its meaning shown. Only for TYPING. */
    private boolean heard;

    /** Right or wrong, exactly as typed. */
    private String typedAnswer;

    /** The card that was picked instead of the right one. */
    private UUID confusedItemId;

    private Integer durationMs;
    private Instant reviewedAt;

    /** The rules at that moment and what they said. Empty for answers older than the schedule. */
    private Integer scheduleVersion;

    /** The chance to remember just before the answer; null for the first one. */
    private BigDecimal predictedRecall;

    private BigDecimal stability;
    private BigDecimal difficulty;
    private Instant dueAt;
}
