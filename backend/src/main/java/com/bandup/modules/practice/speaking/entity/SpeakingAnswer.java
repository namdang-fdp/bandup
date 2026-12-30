package com.bandup.modules.practice.speaking.entity;

import com.bandup.infrastructure.persistence.BaseEntity;

import jakarta.persistence.Entity;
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

/** One question of the examiner and what the learner said to it. */
@Entity
@Table(schema = "practice", name = "speaking_answer")
@Getter
@Setter
public class SpeakingAnswer extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id")
    private SpeakingSession session;

    private int turn;
    private String partCode;

    /** Null when the examiner made the question up. */
    private UUID questionId;

    private boolean followUp;
    private String question;
    private BigDecimal seconds;

    /** Empty for silence. Null when nobody could tell. */
    @JdbcTypeCode(SqlTypes.JSON)
    private List<SpokenPhrase> phrases;

    private String recordingKey;
    private Instant recordingExpiresAt;

    /** The better version read aloud. Null until somebody wanted to hear it. */
    private String betterVoiceKey;

    public boolean spoken() {
        return phrases != null && !phrases.isEmpty();
    }

    public String text() {
        return spoken() ? String.join(" ", phrases.stream().map(SpokenPhrase::text).toList()) : "";
    }

    public void forgetRecording() {
        recordingKey = null;
        recordingExpiresAt = null;
    }
}
