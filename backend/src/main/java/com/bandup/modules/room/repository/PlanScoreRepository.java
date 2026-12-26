package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.PlanScore;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface PlanScoreRepository extends JpaRepository<PlanScore, PlanScore.Key> {
    /** Only of who is still in the room. */
    @Query(
            """
            SELECT s FROM PlanScore s, StudyPlan p, RoomMember m
            WHERE p.id = s.planId AND s.planId = :planId AND s.startsAt = :startsAt
              AND m.roomId = p.roomId AND m.userId = s.userId AND m.leftAt IS NULL
            """)
    List<PlanScore> findBoard(UUID planId, Instant startsAt);

    @Modifying
    @Query("DELETE FROM PlanScore s WHERE s.createdAt < :before")
    void deleteBefore(Instant before);
}
