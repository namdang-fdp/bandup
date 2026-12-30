package com.bandup.modules.practice.speaking.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.practice.scoring.enumType.GradingStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * One question of a graded session, said again. It changes no score. Its id is also the request id
 * for the AI service.
 */
@Entity
@Table(schema = "practice", name = "speaking_try")
@Getter
@Setter
public class SpeakingTry extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "answer_id")
    private SpeakingAnswer answer;

    private UUID uploadId;

    /** FAILED is a fault of ours and does not count. */
    @Enumerated(EnumType.STRING)
    private GradingStatus status = GradingStatus.QUEUED;

    private BigDecimal seconds;

    /** Empty for silence. */
    @JdbcTypeCode(SqlTypes.JSON)
    private List<SpokenPhrase> phrases;

    private String improved;
    private String missing;
    private String model;
    private Integer promptVersion;

    /** A short code, never content. */
    private String error;

    private String recordingKey;
    private Instant recordingExpiresAt;
    private Instant completedAt;

    public void forgetRecording() {
        recordingKey = null;
        recordingExpiresAt = null;
    }
}
