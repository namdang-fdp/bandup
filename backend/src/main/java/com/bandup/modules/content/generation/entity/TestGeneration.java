package com.bandup.modules.content.generation.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.generation.enumType.GenerationFailure;
import com.bandup.modules.content.generation.enumType.GenerationStatus;
import com.bandup.modules.content.generation.enumType.GenerationStep;
import com.bandup.modules.content.importing.entity.ImportMark;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.List;
import java.util.UUID;

/** One part of a test that AI writes in the background. */
@Entity
@Table(schema = "content", name = "generation_job")
@Getter
@Setter
public class TestGeneration extends BaseEntity {
    @Enumerated(EnumType.STRING)
    private ExamCode examCode;

    @JdbcTypeCode(SqlTypes.JSON)
    private GenerationSpec spec;

    @Enumerated(EnumType.STRING)
    private GenerationStatus status;

    private UUID testId;
    private UUID requestedBy;

    /** Decided when the user asked, as roles change: administrators have no limits. */
    private boolean limited;

    /** Goes up when a person tries again, so that ai-service gives a new answer. */
    private int attempt;

    @Enumerated(EnumType.STRING)
    private GenerationStep step;

    private int stepsDone;
    private int stepsTotal;

    @Enumerated(EnumType.STRING)
    private GenerationFailure error;

    /** Once it passed every rule. A second try goes on from here. */
    @JdbcTypeCode(SqlTypes.JSON)
    private GeneratedPart part;

    @JdbcTypeCode(SqlTypes.JSON)
    private List<ImportMark> marks;
}
