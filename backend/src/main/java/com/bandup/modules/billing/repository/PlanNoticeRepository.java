package com.bandup.modules.billing.repository;

import com.bandup.modules.billing.entity.PlanNotice;
import com.bandup.modules.billing.enumType.PlanNoticeStage;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.UUID;

public interface PlanNoticeRepository extends JpaRepository<PlanNotice, UUID> {
    /** Returns 0 when this stage of this end has a notice already. */
    @Modifying
    @Query(
            """
            INSERT INTO PlanNotice (id, subscriptionId, stage, endsAt, createdAt)
            VALUES (:id, :subscriptionId, :stage, :endsAt, :now)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(
            UUID id, UUID subscriptionId, PlanNoticeStage stage, Instant endsAt, Instant now);
}
