package com.bandup.modules.vocabulary.entity;

import com.bandup.modules.vocabulary.enumType.IdeaLevel;
import com.bandup.modules.vocabulary.enumType.IdeaStatus;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UuidGenerator;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * One answer to one question. Its id is also the request id for the AI service, which remembers
 * failures too, so trying again is a new exercise. Every try is kept.
 */
@Entity
@Table(schema = "vocabulary", name = "idea_exercise")
@Getter
@Setter
public class IdeaExercise {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    @Setter(AccessLevel.NONE)
    private UUID id;

    private UUID userId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "question_id")
    private IdeaQuestion question;

    @Enumerated(EnumType.STRING)
    private IdeaLevel targetLevel;

    /** The language of the feedback when it was asked for, so that every retry sends the same. */
    private String language;

    private String answerText;

    @Enumerated(EnumType.STRING)
    private IdeaStatus status = IdeaStatus.SUBMITTED;

    private String model;
    private Integer promptVersion;

    @JdbcTypeCode(SqlTypes.JSON)
    private IdeaFeedback feedback;

    /** A short code, never content. */
    private String error;

    @CreationTimestamp
    @Column(updatable = false)
    @Setter(AccessLevel.NONE)
    private Instant createdAt;

    private Instant completedAt;

    /** In the order of the answer. */
    @OneToMany(mappedBy = "exercise", cascade = CascadeType.PERSIST)
    @OrderBy("id")
    @Setter(AccessLevel.NONE)
    private List<MissingTerm> terms = new ArrayList<>();
}
