package com.bandup.modules.practice.mockexam.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.practice.enumType.Skill;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * The clock of one mock exam. Everything else about it is its attempt, whose row lock also guards
 * this row.
 */
@Entity
@Table(schema = "practice", name = "mock_exam_run")
@Getter
@Setter
public class MockExamRun extends BaseEntity {
    private UUID attemptId;

    /** The skill that is open or comes after the break. Null once the papers are handed in. */
    @Enumerated(EnumType.STRING)
    private Skill currentSkill;

    /** In the future during a break. */
    private Instant sectionStartedAt;

    private Instant sectionDeadlineAt;

    /** In the order they were started. */
    @JdbcTypeCode(SqlTypes.JSON)
    private List<AudioPlay> audioPlayed = List.of();

    /** The latest visit to the speaking room for this exam. */
    private UUID speakingSessionId;

    private Instant speakingDeadlineAt;
    private Instant speakingSkippedAt;
    private Instant spokenAt;

    public void open(Skill skill, Instant from, Instant until) {
        currentSkill = skill;
        sectionStartedAt = from;
        sectionDeadlineAt = until;
    }
}
