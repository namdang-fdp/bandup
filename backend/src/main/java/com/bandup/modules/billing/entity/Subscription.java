package com.bandup.modules.billing.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.billing.enumType.SubscriptionSource;
import com.bandup.modules.billing.enumType.SubscriptionStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/** A plan somebody has or had. Users of the free plan have no row. */
@Entity
@Table(schema = "billing", name = "subscription")
@Getter
@Setter
public class Subscription extends BaseEntity {
    private UUID userId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "plan_id")
    private Plan plan;

    /** The latest payment; earlier ones only show in the orders. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "payment_order_id")
    private PaymentOrder paymentOrder;

    @Enumerated(EnumType.STRING)
    private SubscriptionStatus status = SubscriptionStatus.ACTIVE;

    @Enumerated(EnumType.STRING)
    private SubscriptionSource source;

    private Instant startsAt;

    /** Null for a lifetime plan. An ACTIVE row whose end has passed counts as ended. */
    private Instant endsAt;

    public boolean isRunning(Instant now) {
        return status == SubscriptionStatus.ACTIVE && (endsAt == null || endsAt.isAfter(now));
    }
}
