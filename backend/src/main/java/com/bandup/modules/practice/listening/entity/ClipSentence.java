package com.bandup.modules.practice.listening.entity;

import com.bandup.infrastructure.persistence.BaseEntity;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.List;
import java.util.UUID;

@Entity
@Table(schema = "practice", name = "clip_sentence")
@Getter
@Setter
public class ClipSentence extends BaseEntity {
    private UUID clipId;
    private int sentenceIndex;
    private String text;
    private int wordCount;
    private Integer startMs;
    private Integer endMs;
    private String translation;

    /** One entry per word, null for one the dictionary does not have. Null before preparation. */
    @JdbcTypeCode(SqlTypes.JSON)
    private List<String> ipa;
}
