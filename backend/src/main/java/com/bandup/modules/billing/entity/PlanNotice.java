package com.bandup.modules.billing.entity;

import com.bandup.modules.billing.enumType.PlanNoticeStage;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

/** One notice sent out that a plan ends. */
@Entity
@Table(schema = "billing", name = "plan_notice")
@Getter
public class PlanNotice {
    @Id private UUID id;
    private UUID subscriptionId;

    @Enumerated(EnumType.STRING)
    private PlanNoticeStage stage;

    private Instant endsAt;
    private Instant createdAt;
}
