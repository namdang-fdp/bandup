package com.bandup.modules.vocabulary.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

/** Something a learner could only say in Vietnamese, and the English for it. */
@Entity
@Table(schema = "vocabulary", name = "missing_term")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MissingTerm {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "idea_exercise_id")
    private IdeaExercise exercise;

    private String termVi;
    private String suggestedEn;

    /** The card made from it. The database empties this when the card is deleted. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vocab_item_id")
    @Setter
    private VocabItem item;

    @CreationTimestamp
    @Column(updatable = false)
    private Instant createdAt;

    public MissingTerm(IdeaExercise exercise, String termVi, String suggestedEn) {
        this.exercise = exercise;
        this.termVi = termVi;
        this.suggestedEn = suggestedEn;
    }
}
