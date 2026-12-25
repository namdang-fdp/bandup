package com.bandup.modules.analytics.entity;

import com.bandup.modules.analytics.enumType.ExamCode;
import com.bandup.modules.analytics.enumType.Skill;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.UuidGenerator;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/** One skill of one attempt. The score is null when only some of its parts were taken. */
@Entity
@Table(schema = "analytics", name = "skill_progress")
@Getter
@Setter
public class SkillProgress {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID userId;
    private UUID attemptId;

    @Enumerated(EnumType.STRING)
    private ExamCode examCode;

    private String mode;

    @Enumerated(EnumType.STRING)
    private Skill skill;

    private BigDecimal scaledScore;
    private BigDecimal sureRatio;

    /** When the attempt was submitted. */
    private Instant recordedAt;
}
