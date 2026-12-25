package com.bandup.modules.vocabulary.entity;

import com.bandup.modules.vocabulary.enumType.IdeaKind;
import com.bandup.modules.vocabulary.enumType.IdeaTopic;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import org.hibernate.annotations.Immutable;

import java.util.UUID;

/** Written by migrations only. */
@Entity
@Immutable
@Table(schema = "vocabulary", name = "idea_question")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class IdeaQuestion {
    @Id private UUID id;
    private int position;

    @Enumerated(EnumType.STRING)
    private IdeaTopic topic;

    @Enumerated(EnumType.STRING)
    private IdeaKind kind;

    private String promptEn;
    private String promptVi;
}
