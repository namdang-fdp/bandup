package com.bandup.modules.monitor.repository;

import com.bandup.modules.monitor.entity.DaySum;
import com.bandup.modules.monitor.entity.LastSeen;
import com.bandup.modules.monitor.entity.PersonDay;
import com.bandup.modules.monitor.entity.UserDay;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public interface UserDayRepository extends JpaRepository<UserDay, UserDay.Key> {
    @Modifying
    @Query(
            """
            INSERT INTO UserDay (day, userId, seconds, seenAt)
            VALUES (:day, :userId, 0, :now)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(LocalDate day, UUID userId, Instant now);

    /**
     * Adds the time since the last sign of life, unless the site was closed in between. In the
     * database, so that two windows at once count once.
     */
    @Modifying
    @Query(
            """
            UPDATE UserDay d
            SET d.seconds = d.seconds + CASE WHEN d.seenAt > :gone
                    THEN CAST((:now - d.seenAt) BY SECOND AS Integer) ELSE 0 END,
                d.seenAt = :now
            WHERE d.day = :day AND d.userId = :userId AND d.seenAt < :now
            """)
    int touch(LocalDate day, UUID userId, Instant now, Instant gone);

    @Query(
            """
            SELECT d.day, COUNT(*), SUM(d.seconds)
            FROM UserDay d
            WHERE d.day BETWEEN :from AND :to
            GROUP BY d.day
            """)
    List<DaySum> sums(LocalDate from, LocalDate to);

    @Query("SELECT COUNT(DISTINCT d.userId) FROM UserDay d WHERE d.day BETWEEN :from AND :to")
    long countPeople(LocalDate from, LocalDate to);

    @Query("SELECT DISTINCT d.userId FROM UserDay d WHERE d.day >= :from")
    Set<UUID> findSince(LocalDate from);

    @Query(
            """
            SELECT d.day, d.userId
            FROM UserDay d
            WHERE d.day >= :from AND d.userId IN :userIds
            """)
    List<PersonDay> findDays(LocalDate from, Collection<UUID> userIds);

    /** Within the 90 days that are kept. */
    @Query(
            """
            SELECT d.userId, MAX(d.seenAt), SUM(d.seconds)
            FROM UserDay d
            WHERE d.userId IN :userIds
            GROUP BY d.userId
            """)
    List<LastSeen> lastSeen(Collection<UUID> userIds);

    List<UserDay> findByUserIdOrderByDay(UUID userId);

    @Modifying
    @Query("DELETE FROM UserDay d WHERE d.day < :before")
    void deleteOld(LocalDate before);
}
