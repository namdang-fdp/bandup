package com.bandup.modules.practice.attempt.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.practice.attempt.enumType.SectionStatus;
import com.bandup.modules.practice.enumType.Skill;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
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

@Entity
@Table(schema = "practice", name = "attempt_section")
@Getter
@Setter
public class AttemptSection extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "attempt_id")
    @Setter(AccessLevel.PACKAGE)
    private Attempt attempt;

    /** The part of the test in the content module. */
    private UUID sectionId;

    @Setter(AccessLevel.PACKAGE)
    private int orderIndex;

    @Enumerated(EnumType.STRING)
    private Skill skill;

    private String partCode;

    @Enumerated(EnumType.STRING)
    private SectionStatus status = SectionStatus.IN_PROGRESS;

    private Instant startedAt;
    private Instant submittedAt;

    @OneToMany(mappedBy = "section", cascade = CascadeType.ALL)
    @OrderBy("id")
    @BatchSize(size = 100)
    @Setter(AccessLevel.NONE)
    private List<Answer> answers = new ArrayList<>();

    public void addAnswer(Answer answer) {
        answer.setSection(this);
        answers.add(answer);
    }
}
