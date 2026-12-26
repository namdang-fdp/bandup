package com.bandup.modules.content.generation.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.content.generation.enumType.GenerationAudioKind;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.UUID;

/** A stored sound of a generation, or the place where it will be stored. */
@Entity
@Table(schema = "content", name = "generation_audio")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
public class GenerationAudio extends BaseEntity {
    /** Null once the generation is gone. Then the object goes too. */
    private UUID generationId;

    @Enumerated(EnumType.STRING)
    private GenerationAudioKind kind;

    private int orderIndex;

    /** Of a piece, like its text. */
    private String speaker;

    private String text;

    /** Silence after it. */
    private int pauseMs;

    private String objectKey;

    /** Null until it is stored. */
    private Long sizeBytes;
}
