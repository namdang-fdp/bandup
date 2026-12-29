package com.bandup.modules.practice.attempt.entity;

import com.bandup.infrastructure.persistence.BaseEntity;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.UUID;

/** Made with the first mark. The lock on the attempt keeps two saves apart. */
@Entity
@Table(schema = "practice", name = "section_marks")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SectionMarks extends BaseEntity {
    private UUID attemptSectionId;
    private int revision;

    @JdbcTypeCode(SqlTypes.JSON)
    private MarkContent content = MarkContent.EMPTY;

    public SectionMarks(UUID attemptSectionId) {
        this.attemptSectionId = attemptSectionId;
    }

    public void replace(MarkContent content) {
        this.content = content;
        revision++;
    }
}
