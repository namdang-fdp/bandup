package com.bandup.modules.billing.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

/** Uses held or spent in one quota period. */
@Entity
@Table(schema = "billing", name = "feature_usage")
@Getter
public class FeatureUsage {
    @Id private UUID id;
    private UUID userId;
    private String featureCode;
    private Instant periodStart;
    private int usedCount;
    private Instant updatedAt;
}
