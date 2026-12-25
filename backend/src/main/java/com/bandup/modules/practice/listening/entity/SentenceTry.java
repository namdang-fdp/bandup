package com.bandup.modules.practice.listening.entity;

import com.bandup.modules.practice.listening.enumType.PracticeKind;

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

/** One try of one learner, as raw data for later (ADR-008). Never changed. */
@Entity
@Table(schema = "practice", name = "sentence_try")
@Getter
@Setter
public class SentenceTry {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID userId;
    private UUID clipId;
    private int sentenceIndex;
    private String text;

    @Enumerated(EnumType.STRING)
    private PracticeKind kind;

    private int score;

    @JdbcTypeCode(SqlTypes.JSON)
    private PracticeResult result;

    /** Goes up when PracticeResult changes its shape, so that old rows can still be read. */
    private int resultVersion = 1;

    private Instant receivedAt;
}
