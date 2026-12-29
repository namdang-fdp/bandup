package com.bandup.modules.engagement.entity;

import com.bandup.modules.engagement.enumType.NotificationType;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

/**
 * One thing that happened. Its id is the one of the event, never a new one. Comments are different:
 * those the learner has not read about yet share a row, see NotificationComment.
 */
@Entity
@Table(schema = "engagement", name = "notification")
@Getter
public class Notification {
    @Id private UUID id;
    private UUID userId;

    @Enumerated(EnumType.STRING)
    private NotificationType type;

    /**
     * About a test, a deck or an article: its id, its title at that time and what the reviewer
     * wrote.
     */
    private UUID testId;

    private UUID deckId;
    private UUID postId;

    /** Null when the article is not public. */
    private String postSlug;

    private String title;
    private String note;

    /** About a package: its id, its title and note as above, and how many items it is about. */
    private UUID packageId;

    private Integer itemCount;

    /** About a plan. */
    private String planName;

    /** When the plan or the invitation ends. */
    private Instant endsAt;

    /** About a study room: an invitation, or a study time that {@code title} names. */
    private UUID roomId;

    private String roomName;

    /** Who invited. The id is null in invitations from before it was kept. */
    private UUID personId;

    private String personName;

    private Instant startsAt;

    /** How many comments it stands for, 1 for everything else. */
    private int amount;

    private Instant occurredAt;
    private Instant readAt;
}
