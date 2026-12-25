package com.bandup.modules.analytics.entity;

import com.bandup.modules.analytics.enumType.Confidence;
import com.bandup.modules.analytics.enumType.Skill;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UuidGenerator;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

/** One question of a submitted attempt. Computed again at will, except what the learner said. */
@Entity
@Table(schema = "analytics", name = "question_signal")
@Getter
@Setter
public class QuestionSignal {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID userId;
    private UUID attemptId;
    private UUID questionId;

    @Enumerated(EnumType.STRING)
    private Skill skill;

    private String partCode;
    private String questionType;

    /** Both times are null for the first question of a part, which includes reading the text. */
    private Integer timeToFirstMs;

    private Integer totalTimeMs;
    private int changeCount;
    private int revisitCount;

    /** Null for writing. */
    @Column(name = "is_correct")
    private Boolean correct;

    @Enumerated(EnumType.STRING)
    private Confidence inferredConfidence;

    @Enumerated(EnumType.STRING)
    private Confidence confirmedConfidence;

    @JdbcTypeCode(SqlTypes.JSON)
    private SignalReasons reasons;

    private String ruleVersion;
    private Instant computedAt;
    private Instant confirmedAt;

    /** The learner knows better. Null when nobody knows. */
    public Confidence getConfidence() {
        return confirmedConfidence != null ? confirmedConfidence : inferredConfidence;
    }
}
