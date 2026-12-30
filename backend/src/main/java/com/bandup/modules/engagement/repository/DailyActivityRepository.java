package com.bandup.modules.engagement.repository;

import com.bandup.modules.engagement.entity.DailyActivity;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface DailyActivityRepository extends JpaRepository<DailyActivity, UUID> {
    @Modifying
    @Query(
            """
            INSERT INTO DailyActivity
                (userId, activityDate, minutes, reviewsDone, exercisesDone, targetMinutes, goalMet, updatedAt)
            VALUES (:userId, :day, 0, 0, 0, :targetMinutes, false, :now)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(UUID userId, LocalDate day, Integer targetMinutes, Instant now);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<DailyActivity> findLockedByUserIdAndActivityDate(UUID userId, LocalDate day);

    Optional<DailyActivity> findByUserIdAndActivityDate(UUID userId, LocalDate day);

    List<DailyActivity> findByUserIdOrderByActivityDate(UUID userId);

    List<DailyActivity> findByUserIdInOrderByActivityDate(Collection<UUID> userIds);

    List<DailyActivity> findByUserIdInAndActivityDateBetween(
            Collection<UUID> userIds, LocalDate first, LocalDate last);

    @Query(
            """
            SELECT DISTINCT d.userId FROM DailyActivity d
            WHERE d.userId IN :userIds
              AND (d.minutes > 0 OR d.reviewsDone > 0 OR d.exercisesDone > 0)
            """)
    Set<UUID> findActive(Collection<UUID> userIds);

    @Query("SELECT coalesce(sum(d.xp), 0) FROM DailyActivity d WHERE d.userId = :userId")
    long sumXp(UUID userId);

    /** Every day the learner studied, oldest first. */
    @Query(
            """
            SELECT d.activityDate FROM DailyActivity d
            WHERE d.userId = :userId AND d.activityDate <= :today
            ORDER BY d.activityDate
            """)
    List<LocalDate> days(UUID userId, LocalDate today);
}
