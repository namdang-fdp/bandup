package com.bandup.modules.practice.listening.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.practice.listening.enumType.PracticeKind;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.UUID;

/** The last and the best result of one learner for one sentence. */
@Entity
@Table(schema = "practice", name = "sentence_practice")
@Getter
@Setter
public class SentencePractice extends BaseEntity {
    private UUID userId;
    private UUID clipId;
    private int sentenceIndex;

    @Enumerated(EnumType.STRING)
    private PracticeKind kind;

    private int lastScore;
    private int bestScore;
    private int tries;

    @JdbcTypeCode(SqlTypes.JSON)
    private PracticeResult lastResult;

    public void add(int score, PracticeResult result) {
        lastScore = score;
        bestScore = Math.max(bestScore, score);
        tries++;
        lastResult = result;
    }
}
