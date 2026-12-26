package com.bandup.modules.identity.repository;

import com.bandup.modules.identity.entity.PlanMail;
import com.bandup.modules.identity.enumType.PlanMailStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

public interface PlanMailRepository extends JpaRepository<PlanMail, UUID> {
    @Modifying
    @Query(
            """
            INSERT INTO PlanMail
              (noticeId, userId, planName, endsAt, lastDay, status, createdAt, updatedAt)
            VALUES (:noticeId, :userId, :planName, :endsAt, :lastDay, PENDING, :now, :now)
            ON CONFLICT DO NOTHING
            """)
    void insertIfAbsent(
            UUID noticeId,
            UUID userId,
            String planName,
            Instant endsAt,
            boolean lastDay,
            Instant now);

    @Transactional
    @Modifying
    @Query(
            """
            UPDATE PlanMail m
            SET m.status = :status, m.updatedAt = :now
            WHERE m.noticeId = :noticeId AND m.status = PENDING
            """)
    void end(UUID noticeId, PlanMailStatus status, Instant now);
}
