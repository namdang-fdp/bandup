package com.bandup.modules.engagement.repository;

import com.bandup.modules.engagement.entity.Activity;
import com.bandup.modules.engagement.enumType.ActivitySource;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface ActivityRepository extends JpaRepository<Activity, Activity.Key> {
    boolean existsBySourceAndSourceId(ActivitySource source, UUID sourceId);

    /** Returns 0 when it was counted before. */
    @Modifying
    @Query(
            """
            INSERT INTO Activity (source, sourceId, activityDate, userId, seconds, answers, receivedAt, studiedAt)
            VALUES (:source, :sourceId, :day, :userId, :seconds, :answers, :now, :studiedAt)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(
            ActivitySource source,
            UUID sourceId,
            LocalDate day,
            UUID userId,
            int seconds,
            int answers,
            Instant now,
            Instant studiedAt);

    /** What gives minutes and XP: everything but focus. */
    @Query(
            """
            SELECT a FROM Activity a
            WHERE a.userId = :userId AND a.activityDate = :day AND a.source <> FOCUS
            """)
    List<Activity> practised(UUID userId, LocalDate day);

    @Query(
            """
            SELECT coalesce(sum(a.seconds), 0) FROM Activity a
            WHERE a.userId = :userId AND a.activityDate = :day AND a.source = FOCUS
            """)
    long focused(UUID userId, LocalDate day);
}
