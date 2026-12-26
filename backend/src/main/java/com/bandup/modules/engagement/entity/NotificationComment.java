package com.bandup.modules.engagement.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

/** A comment a learner was told about. */
@Entity
@Table(schema = "engagement", name = "notification_comment")
@IdClass(NotificationComment.Key.class)
@Getter
public class NotificationComment {
    public record Key(UUID userId, UUID commentId) {}

    @Id private UUID userId;
    @Id private UUID commentId;
    private Instant occurredAt;
}
