package com.bandup.modules.billing.entity;

import com.bandup.modules.billing.enumType.HoldStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

/** One use taken for one request of the calling module. */
@Entity
@Table(schema = "billing", name = "feature_hold")
@Getter
public class FeatureHold {
    @Id private UUID requestId;
    private UUID userId;
    private String featureCode;

    /** The usage row that was charged, so a late release returns there. */
    private Instant periodStart;

    /** Set when a gift was charged instead of the plan. */
    private UUID bonusId;

    @Enumerated(EnumType.STRING)
    private HoldStatus status;

    private Instant createdAt;
    private Instant updatedAt;
}
