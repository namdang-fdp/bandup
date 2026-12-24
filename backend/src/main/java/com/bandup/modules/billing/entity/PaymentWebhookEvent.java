package com.bandup.modules.billing.entity;

import com.bandup.modules.billing.enumType.PaymentProvider;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import lombok.Getter;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UuidGenerator;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

/** One signed transfer notice. For looking things up; the order decides what was granted. */
@Entity
@Table(schema = "billing", name = "payment_webhook_event")
@Getter
public class PaymentWebhookEvent {
    /** Never the payer's name or bank account. */
    public record Payload(
            long orderCode,
            long amount,
            String currency,
            String code,
            String reference,
            String transactionDateTime) {}

    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    /** Null when we do not know the order. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "payment_order_id")
    private PaymentOrder paymentOrder;

    @Enumerated(EnumType.STRING)
    private PaymentProvider provider;

    /** payOS has no event id, so this is its link id and the bank's reference. */
    private String providerEventId;

    @JdbcTypeCode(SqlTypes.JSON)
    private Payload payload;

    private boolean signatureValid;
    private Instant receivedAt;

    /** Null when the money did not match an order, which needs a human. */
    private Instant processedAt;
}
