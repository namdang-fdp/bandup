package com.bandup.modules.practice.scoring.entity;

import com.bandup.modules.practice.attempt.entity.AttemptSection;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.scoring.enumType.ScoreScale;

import jakarta.persistence.Column;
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
 * The score of one part, of a whole skill when there is no section, or of a whole mock exam when
 * there is no skill either. Never changed.
 */
@Entity
@Table(schema = "practice", name = "score_result")
@Getter
@Setter
public class ScoreResult {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID attemptId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "attempt_section_id")
    private AttemptSection section;

    @Enumerated(EnumType.STRING)
    private Skill skill;

    private String scoringPolicy;
    private BigDecimal rawScore;
    private BigDecimal maxScore;

    /**
     * Only for a complete skill or a placement test; practising single parts has no place on the
     * exam's scale.
     */
    private BigDecimal scaledScore;

    @Enumerated(EnumType.STRING)
    private ScoreScale scale;

    /** Only for a whole mock exam that reached one. */
    private String level;

    @Column(name = "is_estimate")
    private boolean estimate;

    private Instant computedAt;
}
