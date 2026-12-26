package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.RoomNextPlan;
import com.bandup.modules.room.entity.StudyPlan;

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

public interface StudyPlanRepository extends JpaRepository<StudyPlan, UUID> {
    List<StudyPlan> findByRoomIdOrderByStartsAt(UUID roomId);

    Optional<StudyPlan> findByIdAndRoomId(UUID id, UUID roomId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<StudyPlan> findLockedById(UUID id);

    int countByRoomId(UUID roomId);

    /** Somebody has to be reminded, or a repeated one is over. */
    @Query(
            """
            SELECT p.id FROM StudyPlan p
            WHERE p.remindAt <= :now OR p.repeats <> NONE AND p.endsAt <= :now
            """)
    List<UUID> findDue(Instant now, Limit limit);

    @Query(
            """
            SELECT p.roomId, min(p.startsAt) FROM StudyPlan p
            WHERE p.roomId IN :roomIds AND p.endsAt > :now GROUP BY p.roomId
            """)
    List<RoomNextPlan> findNext(Collection<UUID> roomIds, Instant now);

    @Modifying
    @Query("DELETE FROM StudyPlan p WHERE p.roomId = :roomId")
    void deleteOfRoom(UUID roomId);

    @Modifying
    @Query("DELETE FROM StudyPlan p WHERE p.repeats = NONE AND p.endsAt < :before")
    void deleteOver(Instant before);
}
