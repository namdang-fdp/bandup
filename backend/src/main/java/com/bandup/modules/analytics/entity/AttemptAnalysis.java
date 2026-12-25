package com.bandup.modules.analytics.entity;

import com.bandup.modules.analytics.enumType.Confirmation;
import com.bandup.modules.analytics.enumType.ExamCode;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.springframework.data.domain.Persistable;

import java.time.Instant;
import java.util.UUID;

/** What is known about one attempt. Without {@code computedAt} there are no signals yet. */
@Entity
@Table(schema = "analytics", name = "attempt_analysis")
@Getter
@Setter
public class AttemptAnalysis implements Persistable<UUID> {
    @Id private UUID attemptId;
    private UUID userId;
    private UUID testId;

    @Enumerated(EnumType.STRING)
    private ExamCode examCode;

    private Instant submittedAt;

    @Enumerated(EnumType.STRING)
    private Confirmation confirmation = Confirmation.OPEN;

    private String ruleVersion;
    private Instant computedAt;

    @Override
    public UUID getId() {
        return attemptId;
    }

    /** Saved once by hand; later changes are found by Hibernate. */
    @Override
    public boolean isNew() {
        return true;
    }
}
