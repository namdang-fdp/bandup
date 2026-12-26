package com.bandup.modules.engagement.repository;

import com.bandup.modules.engagement.entity.NotificationComment;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.UUID;

public interface NotificationCommentRepository
        extends JpaRepository<NotificationComment, NotificationComment.Key> {
    @Modifying
    @Query(
            """
            INSERT INTO NotificationComment (userId, commentId, occurredAt)
            VALUES (:userId, :commentId, :occurredAt)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(UUID userId, UUID commentId, Instant occurredAt);

    @Modifying
    @Query("DELETE FROM NotificationComment c WHERE c.occurredAt < :before")
    int deleteBefore(Instant before);
}
