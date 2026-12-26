package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.StudySession;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StudySessionRepository extends JpaRepository<StudySession, UUID> {
    @Query("SELECT s FROM StudySession s WHERE s.userId = :userId AND s.status = RUNNING")
    Optional<StudySession> findRunning(UUID userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM StudySession s WHERE s.userId = :userId AND s.status = RUNNING")
    Optional<StudySession> findRunningLocked(UUID userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query(
            "SELECT s FROM StudySession s WHERE s.roomId = :roomId AND s.status = RUNNING ORDER BY s.id")
    List<StudySession> findRunningInRoomLocked(UUID roomId);

    /** Returns 0 when the learner already studies: the unique index allows one. */
    @Modifying
    @Query(
            """
            INSERT INTO StudySession
              (id, userId, roomId, status, startedAt, lastSeenAt, lastActiveAt, focusSeconds)
            VALUES (:id, :userId, :roomId, RUNNING, :at, :now, :now, 0)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(UUID id, UUID userId, UUID roomId, Instant at, Instant now);

    /**
     * Returns 0 when no session runs here, or one that is over though nobody ended it yet. {@code
     * roomIds} may not be empty.
     */
    @Modifying
    @Query(
            """
            UPDATE StudySession s
            SET s.lastSeenAt = :now,
                s.lastActiveAt = CASE WHEN :active = true THEN :now ELSE s.lastActiveAt END
            WHERE s.userId = :userId AND s.status = RUNNING
              AND (s.roomId IS NULL OR s.roomId IN :roomIds AND s.lastSeenAt >= :seenAfter)
              AND s.lastActiveAt >= :activeAfter
            """)
    int touch(
            UUID userId,
            Collection<UUID> roomIds,
            boolean active,
            Instant now,
            Instant seenAfter,
            Instant activeAfter);

    @Query(
            """
            SELECT s.userId FROM StudySession s
            WHERE s.status = RUNNING
              AND (s.roomId IS NOT NULL AND s.lastSeenAt < :seenBefore
                OR s.lastActiveAt < :activeBefore)
            """)
    List<UUID> findStale(Instant seenBefore, Instant activeBefore, Limit limit);

    @Query("SELECT coalesce(sum(s.focusSeconds), 0) FROM StudySession s WHERE s.userId = :userId")
    long sumFocus(UUID userId);

    @Query("SELECT coalesce(max(s.focusSeconds), 0) FROM StudySession s WHERE s.userId = :userId")
    long longest(UUID userId);
}
