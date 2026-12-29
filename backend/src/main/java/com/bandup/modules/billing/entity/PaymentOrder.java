package com.bandup.modules.billing.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.billing.enumType.OrderStatus;
import com.bandup.modules.billing.enumType.PaymentProblem;
import com.bandup.modules.billing.enumType.PaymentProvider;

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

/** One month of one plan at the price of the day it was ordered. */
@Entity
@Table(schema = "billing", name = "payment_order")
@Getter
@Setter
public class PaymentOrder extends BaseEntity {
    private UUID userId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "plan_id")
    private Plan plan;

    @Enumerated(EnumType.STRING)
    private PaymentProvider provider = PaymentProvider.PAYOS;

    /** The number payOS knows the order by. */
    private long orderCode;

    private long amountVnd;

    @Enumerated(EnumType.STRING)
    private OrderStatus status = OrderStatus.PENDING;

    private String checkoutUrl;
    private Instant expiresAt;
    private Instant paidAt;
    private Instant refundedAt;

    /** The account is deleted; the order stays. */
    private boolean buyerErased;

    /** Null unless somebody has to look at it by hand. */
    @Enumerated(EnumType.STRING)
    private PaymentProblem problem;
}
