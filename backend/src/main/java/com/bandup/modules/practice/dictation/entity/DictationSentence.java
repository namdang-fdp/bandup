package com.bandup.modules.practice.dictation.entity;

import com.bandup.infrastructure.persistence.BaseEntity;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

/** The last try of one learner at one sentence. The clip is an AudioClip of the content module. */
@Entity
@Table(schema = "practice", name = "dictation_sentence")
@Getter
@Setter
public class DictationSentence extends BaseEntity {
    private UUID userId;
    private UUID testId;
    private UUID clipId;
    private int sentenceIndex;
    private String response;
    private int correctWords;
    private int totalWords;
}
