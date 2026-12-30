package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.RoomReport;
import com.bandup.modules.room.entity.RoomSeats;
import com.bandup.modules.room.enumType.ReportStatus;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public interface RoomReportRepository extends JpaRepository<RoomReport, UUID> {
    Page<RoomReport> findByStatusOrderById(ReportStatus status, Pageable page);

    Page<RoomReport> findByStatusNotOrderByHandledAtDesc(ReportStatus status, Pageable page);

    int countByStatus(ReportStatus status);

    @Query(
            """
            SELECT count(r) > 0 FROM RoomReport r
            WHERE r.reporterId = :reporterId AND r.status = OPEN AND r.roomId = :roomId
              AND r.userId IS NOT DISTINCT FROM :userId
              AND r.messageId IS NOT DISTINCT FROM :messageId
            """)
    boolean isOpen(UUID reporterId, UUID roomId, UUID userId, UUID messageId);

    /**
     * How many different people have open reports about somebody they were in the alley with at the
     * time. The same person again does not count.
     */
    @Query(
            """
            SELECT count(DISTINCT r.reporterId) FROM RoomReport r, Room a
            WHERE a.id = r.roomId AND a.kind = ALLEY AND r.userId = :userId AND r.status = OPEN
              AND r.createdAt >= :since
              AND EXISTS (
                SELECT 1 FROM RoomMember x, RoomMember y
                WHERE x.roomId = r.roomId AND x.userId = r.reporterId
                  AND y.roomId = r.roomId AND y.userId = r.userId
                  AND (y.leftAt IS NULL OR y.leftAt > x.joinedAt)
                  AND (x.leftAt IS NULL OR x.leftAt > y.joinedAt)
              )
            """)
    int countAlleyReporters(UUID userId, Instant since);

    /** Whether an administrator still has to look at something they did in an alley. */
    @Query(
            """
            SELECT count(r) > 0 FROM RoomReport r, Room a
            WHERE a.id = r.roomId AND a.kind = ALLEY AND r.userId = :userId AND r.status = OPEN
            """)
    boolean isWaiting(UUID userId);

    /** Messages this learner reported and does not want to see again. */
    @Query(
            "SELECT r.messageId FROM RoomReport r WHERE r.reporterId = :userId AND r.messageId IS NOT NULL")
    Set<UUID> findMessagesOf(UUID userId);

    @Query(
            "SELECT r.reporterId FROM RoomReport r WHERE r.messageId = :messageId AND r.reporterId IS NOT NULL")
    Set<UUID> findReporters(UUID messageId);

    @Query(
            """
            SELECT r.roomId, count(r) FROM RoomReport r
            WHERE r.roomId IN :roomIds AND r.status = OPEN GROUP BY r.roomId
            """)
    List<RoomSeats> countOpen(Collection<UUID> roomIds);

    @Modifying
    @Query(
            """
            UPDATE RoomReport r SET r.reporterId = NULL, r.messageText = NULL, r.note = NULL
            WHERE r.handledAt < :before AND r.reporterId IS NOT NULL
            """)
    void forget(Instant before);
}
