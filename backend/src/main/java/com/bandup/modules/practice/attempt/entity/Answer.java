package com.bandup.modules.practice.attempt.entity;

import com.bandup.infrastructure.persistence.BaseEntity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/** Exists for every question from the start, so saving only ever updates a row. */
@Entity
@Table(schema = "practice", name = "answer")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Answer extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "attempt_section_id")
    @Setter(AccessLevel.PACKAGE)
    private AttemptSection section;

    @Setter(AccessLevel.NONE)
    private UUID questionId;

    /** Null until answered. */
    @JdbcTypeCode(SqlTypes.JSON)
    private AnswerContent response;

    @Column(name = "is_correct")
    private Boolean correct;

    private BigDecimal pointsAwarded;
    private boolean markedForReview;
    private Instant answeredAt;

    public Answer(UUID questionId) {
        this.questionId = questionId;
    }
}
