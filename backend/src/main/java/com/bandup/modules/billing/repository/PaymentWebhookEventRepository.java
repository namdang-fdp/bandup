package com.bandup.modules.billing.repository;

import com.bandup.modules.billing.entity.PaymentOrder;
import com.bandup.modules.billing.entity.PaymentWebhookEvent;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

public interface PaymentWebhookEventRepository extends JpaRepository<PaymentWebhookEvent, UUID> {
    @Modifying
    @Transactional
    @Query(
            """
            INSERT INTO PaymentWebhookEvent
              (paymentOrder, provider, providerEventId, payload, signatureValid, receivedAt)
            VALUES (:order, PAYOS, :eventId, :payload, TRUE, :now)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(
            PaymentOrder order, String eventId, PaymentWebhookEvent.Payload payload, Instant now);

    @Modifying
    @Transactional
    @Query(
            """
            UPDATE PaymentWebhookEvent e
            SET e.processedAt = :now
            WHERE e.providerEventId = :eventId AND e.processedAt IS NULL
            """)
    int markProcessed(String eventId, Instant now);
}
