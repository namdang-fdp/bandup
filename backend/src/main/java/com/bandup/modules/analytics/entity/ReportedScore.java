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
import java.time.LocalDate;
import java.util.UUID;

/**
 * One skill of an exam taken elsewhere, on the scale of that exam. Never changed: a correction is a
 * new set with a later {@code reportedAt}.
 */
@Entity
@Table(schema = "analytics", name = "reported_score")
@Getter
@Setter
public class ReportedScore {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID userId;

    @Enumerated(EnumType.STRING)
    private ExamCode examCode;

    @Enumerated(EnumType.STRING)
    private Skill skill;

    private BigDecimal score;
    private LocalDate takenOn;

    /** The same for all skills that were sent together. */
    private Instant reportedAt;
}
