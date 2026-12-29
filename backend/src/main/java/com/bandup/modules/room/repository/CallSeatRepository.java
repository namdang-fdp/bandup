package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.CallSeat;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CallSeatRepository extends JpaRepository<CallSeat, UUID> {
    @Query("SELECT s FROM CallSeat s WHERE s.userId = :userId AND s.leftAt IS NULL")
    Optional<CallSeat> findTaken(UUID userId);

    @Query(
            "SELECT s FROM CallSeat s WHERE s.roomId = :roomId AND s.leftAt IS NULL ORDER BY s.enteredAt, s.id")
    List<CallSeat> findTakenIn(UUID roomId);

    @Query("SELECT s FROM CallSeat s WHERE s.leftAt IS NULL ORDER BY s.roomId, s.id")
    List<CallSeat> findTaken();

    @Query("SELECT s FROM CallSeat s WHERE s.leftAt IS NULL AND s.seenAt < :before")
    List<CallSeat> findSilent(Instant before, Limit limit);

    /** Returns 0 when the seat is gone or not theirs. */
    @Modifying
    @Query(
            """
            UPDATE CallSeat s SET s.seenAt = :now
            WHERE s.id = :id AND s.roomId = :roomId AND s.userId = :userId
              AND s.sessionHash = :sessionHash AND s.leftAt IS NULL
            """)
    int touch(UUID id, UUID roomId, UUID userId, String sessionHash, Instant now);

    /** Takes the tracks and views with it. */
    @Modifying
    @Query("DELETE FROM CallSeat s WHERE s.leftAt < :before")
    int deleteOld(Instant before);

    /** In study rooms. */
    @Query(
            """
            SELECT count(s) FROM CallSeat s, Room r
            WHERE r.id = s.roomId AND r.kind = STUDY AND s.leftAt IS NULL
            """)
    int countTaken();
}
