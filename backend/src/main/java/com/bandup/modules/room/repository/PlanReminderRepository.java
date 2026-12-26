package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.PlanReminder;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public interface PlanReminderRepository extends JpaRepository<PlanReminder, PlanReminder.Key> {
    @Query("SELECT r.planId FROM PlanReminder r WHERE r.userId = :userId AND r.planId IN :planIds")
    Set<UUID> findWanted(UUID userId, Collection<UUID> planIds);

    /** Only who is still in the room. */
    @Query(
            """
            SELECT r.userId FROM PlanReminder r, StudyPlan p, RoomMember m
            WHERE p.id = r.planId AND r.planId = :planId
              AND m.roomId = p.roomId AND m.userId = r.userId AND m.leftAt IS NULL
            """)
    List<UUID> findPeople(UUID planId);

    @Query(
            """
            SELECT count(r) > 0 FROM PlanReminder r, StudyPlan p, RoomMember m
            WHERE r.userId = :userId AND p.id = r.planId AND p.remindAt < :before
              AND m.roomId = p.roomId AND m.userId = r.userId AND m.leftAt IS NULL
            """)
    boolean isDue(UUID userId, Instant before);
}
