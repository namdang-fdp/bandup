package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.StudyTimer;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StudyTimerRepository extends JpaRepository<StudyTimer, UUID> {
    Optional<StudyTimer> findByRoomId(UUID roomId);

    List<StudyTimer> findByRoomIdIn(Collection<UUID> roomIds);

    Optional<StudyTimer> findByUserId(UUID userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<StudyTimer> findLockedById(UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<StudyTimer> findLockedByRoomId(UUID roomId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<StudyTimer> findLockedByUserId(UUID userId);

    @Query("SELECT t.id FROM StudyTimer t WHERE t.endsAt <= :now ORDER BY t.endsAt")
    List<UUID> findDue(Instant now, Limit limit);

    /** Clocks of rooms nobody has been in since, and of learners who no longer study alone. */
    @Query(
            """
            SELECT t.id FROM StudyTimer t
            WHERE t.status <> IDLE
              AND (EXISTS (
                    SELECT 1 FROM Room r WHERE r.id = t.roomId AND r.lastActiveAt < :before)
                OR t.userId IS NOT NULL AND NOT EXISTS (
                    SELECT 1 FROM StudySession s
                    WHERE s.userId = t.userId AND s.roomId IS NULL AND s.status = RUNNING))
            """)
    List<UUID> findForgotten(Instant before, Limit limit);
}
