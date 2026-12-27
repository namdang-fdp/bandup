package com.bandup.modules.billing.entity;

import com.bandup.infrastructure.persistence.BaseEntity;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/** Uses of one feature that an administrator gave to one user. */
@Entity
@Table(schema = "billing", name = "bonus_use")
@Getter
@Setter
public class BonusUse extends BaseEntity {
    private UUID userId;
    private String featureCode;
    private int grantedCount;
    private int usedCount;

    /** Null: until used up. */
    private Instant endsAt;

    private String note;
    private UUID grantedBy;
}
