package com.bandup.modules.billing.repository;

import com.bandup.modules.billing.entity.BonusUse;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface BonusUseRepository extends JpaRepository<BonusUse, UUID> {
    List<BonusUse> findByUserIdOrderByCreatedAtDesc(UUID userId);

    /** Those that end first come first. */
    @Query(
            """
            SELECT b FROM BonusUse b
            WHERE b.userId = :userId
              AND b.usedCount < b.grantedCount
              AND (b.endsAt IS NULL OR b.endsAt > :now)
            ORDER BY b.endsAt NULLS LAST, b.createdAt
            """)
    List<BonusUse> findLeft(UUID userId, Instant now);

    /** Returns 0 when somebody else took the last one. */
    @Modifying
    @Query(
            """
            UPDATE BonusUse b
            SET b.usedCount = b.usedCount + 1, b.updatedAt = :now
            WHERE b.id = :id AND b.usedCount < b.grantedCount
            """)
    int take(UUID id, Instant now);

    @Modifying
    @Query(
            """
            UPDATE BonusUse b
            SET b.usedCount = b.usedCount - 1, b.updatedAt = :now
            WHERE b.id = :id AND b.usedCount > 0
            """)
    int giveBack(UUID id, Instant now);

    /** Leaves only what was used, so that nothing is left to take. */
    @Modifying
    @Query(
            """
            UPDATE BonusUse b
            SET b.grantedCount = b.usedCount, b.updatedAt = :now
            WHERE b.id = :id
            """)
    int withdraw(UUID id, Instant now);
}
