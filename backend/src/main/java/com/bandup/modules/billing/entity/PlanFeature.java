package com.bandup.modules.billing.entity;

import com.bandup.modules.billing.enumType.QuotaPeriod;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

/** How often a plan allows one AI feature. A feature without a row is locked. */
@Entity
@Table(schema = "billing", name = "plan_feature")
@Getter
public class PlanFeature {
    @Id private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "plan_id")
    private Plan plan;

    private String featureCode;
    private int quota;

    @Enumerated(EnumType.STRING)
    private QuotaPeriod quotaPeriod;

    private Instant createdAt;
}
