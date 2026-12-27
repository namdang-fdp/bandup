package com.bandup.modules.monitor.repository;

import com.bandup.modules.monitor.entity.CallFailure;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.UUID;

public interface CallFailureRepository extends JpaRepository<CallFailure, UUID> {
    /** The latest first. A missing filter fits all. */
    @Query(
            """
            SELECT f FROM CallFailure f
            WHERE (:requestId IS NULL OR f.requestId = :requestId)
              AND (:userId IS NULL OR f.userId = :userId)
            ORDER BY f.failedAt DESC, f.id DESC
            """)
    Page<CallFailure> search(String requestId, UUID userId, Pageable page);

    @Modifying
    @Query("DELETE FROM CallFailure f WHERE f.failedAt < :before")
    void deleteOld(Instant before);
}
