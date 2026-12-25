package com.bandup.modules.engagement.repository;

import com.bandup.modules.engagement.entity.Reminder;
import com.bandup.modules.engagement.enumType.ReminderStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface ReminderRepository extends JpaRepository<Reminder, UUID> {
    boolean existsByUserIdAndReminderDate(UUID userId, LocalDate day);

    List<Reminder> findByStatusOrderByScheduledFor(ReminderStatus status);

    long countBySentAtGreaterThanEqual(Instant from);

    /** Only one that still waits can end. */
    @Modifying
    @Transactional
    @Query(
            """
            UPDATE Reminder r SET r.status = :status, r.sentAt = :sentAt
            WHERE r.id = :id AND r.status = SCHEDULED
            """)
    int end(UUID id, ReminderStatus status, Instant sentAt);
}
