package com.bandup.modules.vocabulary.entity;

import com.bandup.modules.vocabulary.enumType.IdeaKind;
import com.bandup.modules.vocabulary.enumType.IdeaTopic;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

/** Never edited: answers point at it. Better words are a new question. */
@Entity
@Immutable
@Table(schema = "vocabulary", name = "idea_question")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class IdeaQuestion {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private int position;

    @Enumerated(EnumType.STRING)
    private IdeaTopic topic;

    @Enumerated(EnumType.STRING)
    private IdeaKind kind;

    private String promptEn;
    private String promptVi;

    @CreationTimestamp private Instant createdAt;

    public IdeaQuestion(
            int position, IdeaTopic topic, IdeaKind kind, String promptEn, String promptVi) {
        this.position = position;
        this.topic = topic;
        this.kind = kind;
        this.promptEn = promptEn;
        this.promptVi = promptVi;
    }
}
