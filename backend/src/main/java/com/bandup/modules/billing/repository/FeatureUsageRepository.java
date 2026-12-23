package com.bandup.modules.billing.repository;

import com.bandup.modules.billing.entity.FeatureUsage;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/** Reads and writes counters in the database only, so parallel requests never lose a use. */
public interface FeatureUsageRepository extends JpaRepository<FeatureUsage, UUID> {
    @Query(
            """
            SELECT u.usedCount FROM FeatureUsage u
            WHERE u.userId = :userId
              AND u.featureCode = :featureCode
              AND u.periodStart = :periodStart
            """)
    Optional<Integer> findUsed(UUID userId, String featureCode, Instant periodStart);

    @Modifying
    @Query(
            """
            INSERT INTO FeatureUsage (userId, featureCode, periodStart, usedCount, updatedAt)
            VALUES (:userId, :featureCode, :periodStart, :used, :now)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(UUID userId, String featureCode, Instant periodStart, int used, Instant now);

    /** Returns 0 when nothing is left. */
    @Modifying
    @Query(
            """
            UPDATE FeatureUsage u
            SET u.usedCount = u.usedCount + 1, u.updatedAt = :now
            WHERE u.userId = :userId
              AND u.featureCode = :featureCode
              AND u.periodStart = :periodStart
              AND u.usedCount < :quota
            """)
    int take(UUID userId, String featureCode, Instant periodStart, int quota, Instant now);

    @Modifying
    @Query(
            """
            UPDATE FeatureUsage u
            SET u.usedCount = u.usedCount - 1, u.updatedAt = :now
            WHERE u.userId = :userId
              AND u.featureCode = :featureCode
              AND u.periodStart = :periodStart
              AND u.usedCount > 0
            """)
    int giveBack(UUID userId, String featureCode, Instant periodStart, Instant now);
}
