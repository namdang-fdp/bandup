package com.bandup.modules.engagement.repository;

import com.bandup.modules.engagement.entity.GoalSetting;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface GoalSettingRepository extends JpaRepository<GoalSetting, UUID> {
    @Modifying
    @Query(
            """
            INSERT INTO GoalSetting
                (userId, unsubscribeToken, targetMinutes, reminderEnabled, reminderTime, updatedAt)
            VALUES (:userId, :token, :targetMinutes, false, :time, :now)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(UUID userId, String token, int targetMinutes, LocalTime time, Instant now);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<GoalSetting> findLockedByUserId(UUID userId);

    @Query(
            """
            SELECT g.userId FROM GoalSetting g
            WHERE g.reminderEnabled AND g.nextReminderAt <= :now
            ORDER BY g.nextReminderAt
            """)
    List<UUID> findDue(Instant now);

    @Modifying
    @Query("UPDATE GoalSetting g SET g.reminderEnabled = false WHERE g.unsubscribeToken = :token")
    int turnOff(String token);
}
