package com.bandup.modules.community.repository;

import com.bandup.modules.community.entity.Report;
import com.bandup.modules.community.enumType.ReportReason;
import com.bandup.modules.community.enumType.ReportStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface ReportRepository extends JpaRepository<Report, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Report> findLockedById(UUID id);

    /** Does nothing when the learner has an open report about it. */
    @Modifying
    @Query(
            """
            INSERT INTO Report (reporterId, postId, commentId, reason, note, status, createdAt)
            VALUES (:reporterId, :postId, :commentId, :reason, :note, OPEN, :now)
            ON CONFLICT DO NOTHING
            """)
    void insertIfAbsent(
            UUID reporterId,
            UUID postId,
            UUID commentId,
            ReportReason reason,
            String note,
            Instant now);

    Page<Report> findByStatusOrderById(ReportStatus status, Pageable page);

    @Modifying
    @Query(
            """
            UPDATE Report r SET r.status = RESOLVED, r.closedBy = :actorId, r.closedAt = :now
            WHERE r.status = OPEN AND (r.postId = :targetId OR r.commentId = :targetId)
            """)
    void resolveAbout(UUID targetId, UUID actorId, Instant now);

    @Modifying
    @Query(
            """
            UPDATE Report r SET r.reporterId = NULL
            WHERE r.status <> OPEN AND r.closedAt < :before AND r.reporterId IS NOT NULL
            """)
    int forgetReporters(Instant before);
}
