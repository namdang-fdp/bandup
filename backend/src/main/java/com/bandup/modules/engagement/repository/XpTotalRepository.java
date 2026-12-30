package com.bandup.modules.engagement.repository;

import com.bandup.modules.engagement.entity.XpTotal;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface XpTotalRepository extends JpaRepository<XpTotal, UUID> {
    @Modifying
    @Query(
            """
            INSERT INTO XpTotal (userId, xp, updatedAt) VALUES (:userId, 0, :now)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(UUID userId, Instant now);

    @Query("SELECT x.userId FROM XpTotal x ORDER BY x.userId")
    List<UUID> findUserIds();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<XpTotal> findLockedByUserId(UUID userId);
}
