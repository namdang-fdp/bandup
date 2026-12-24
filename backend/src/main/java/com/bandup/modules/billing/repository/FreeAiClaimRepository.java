package com.bandup.modules.billing.repository;

import com.bandup.modules.billing.entity.FreeAiClaim;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.UUID;

public interface FreeAiClaimRepository extends JpaRepository<FreeAiClaim, UUID> {
    /** Returns 0 when the user or the Google account has claimed before. */
    @Modifying
    @Query(
            """
            INSERT INTO FreeAiClaim (userId, googleHash, createdAt)
            VALUES (:userId, :googleHash, :now)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(UUID userId, String googleHash, Instant now);
}
