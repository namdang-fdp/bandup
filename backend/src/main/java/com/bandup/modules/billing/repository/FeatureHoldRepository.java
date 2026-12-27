package com.bandup.modules.billing.repository;

import com.bandup.modules.billing.entity.FeatureHold;
import com.bandup.modules.billing.enumType.HoldStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface FeatureHoldRepository extends JpaRepository<FeatureHold, UUID> {
    /** Returns 0 when the request id is taken, waiting for a transaction that is inserting it. */
    @Modifying
    @Query(
            """
            INSERT INTO FeatureHold
              (requestId, userId, featureCode, periodStart, status, createdAt, updatedAt)
            VALUES (:requestId, :userId, :featureCode, :periodStart, HELD, :now, :now)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(
            UUID requestId, UUID userId, String featureCode, Instant periodStart, Instant now);

    @Modifying
    @Query("UPDATE FeatureHold h SET h.bonusId = :bonusId WHERE h.requestId = :requestId")
    int chargeTo(UUID requestId, UUID bonusId);

    /** Returns 0 unless the use was still held. */
    @Modifying
    @Query(
            """
            UPDATE FeatureHold h
            SET h.status = :status, h.updatedAt = :now
            WHERE h.requestId = :requestId AND h.status = HELD
            """)
    int close(UUID requestId, HoldStatus status, Instant now);

    /** Uses of the plan since then, without those given back. */
    @Query(
            """
            SELECT count(h) FROM FeatureHold h
            WHERE h.userId = :userId AND h.createdAt >= :since AND h.status <> RELEASED
              AND h.bonusId IS NULL
            """)
    long countUsedSince(UUID userId, Instant since);

    @Query(
            """
            SELECT h.requestId FROM FeatureHold h
            WHERE h.status = HELD AND h.createdAt < :before
            """)
    List<UUID> findHeldBefore(Instant before);
}
