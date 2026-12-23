package com.bandup.modules.practice.attempt.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.practice.attempt.enumType.AttemptMode;
import com.bandup.modules.practice.attempt.enumType.AttemptStatus;
import com.bandup.modules.practice.enumType.ExamCode;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.BatchSize;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** One learner taking the chosen parts of one version of a test. */
@Entity
@Table(schema = "practice", name = "attempt")
@Getter
@Setter
public class Attempt extends BaseEntity {
    private UUID userId;
    private UUID testId;

    @Enumerated(EnumType.STRING)
    private ExamCode examCode;

    @Enumerated(EnumType.STRING)
    private AttemptMode mode;

    @Enumerated(EnumType.STRING)
    private AttemptStatus status = AttemptStatus.IN_PROGRESS;

    private Integer timeLimitSeconds;
    private Instant startedAt;
    private Instant submittedAt;
    private Instant gradedAt;

    @OneToMany(mappedBy = "attempt", cascade = CascadeType.ALL)
    @OrderBy("orderIndex")
    @BatchSize(size = 100)
    @Setter(AccessLevel.NONE)
    private List<AttemptSection> sections = new ArrayList<>();

    public void addSection(AttemptSection section) {
        section.setAttempt(this);
        section.setOrderIndex(sections.size());
        sections.add(section);
    }

    /** Null without a time limit. */
    public Instant getDeadlineAt() {
        return timeLimitSeconds == null ? null : startedAt.plusSeconds(timeLimitSeconds);
    }
}
