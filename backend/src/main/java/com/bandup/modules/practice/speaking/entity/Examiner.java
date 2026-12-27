package com.bandup.modules.practice.speaking.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.practice.speaking.enumType.ExaminerStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

/** A face and a voice for the speaking room. */
@Entity
@Table(schema = "practice", name = "examiner")
@Getter
@Setter
public class Examiner extends BaseEntity {
    private UUID ownerId;
    private String name;
    private String voice;
    private boolean shared;

    @Enumerated(EnumType.STRING)
    private ExaminerStatus status = ExaminerStatus.CONVERTING;

    /** What the owner uploaded, until it is converted. */
    private String sourceKey;

    private String modelKey;
    private Long modelBytes;

    /** A picture with a transparent background. Null until Blender has taken it. */
    private String portraitKey;

    private int portraitTries;

    /** A short code, never content. */
    private String error;

    /** Everybody may use a shared one, and only the owner any other. */
    public boolean usableBy(UUID userId) {
        return shared || ownerId.equals(userId);
    }
}
