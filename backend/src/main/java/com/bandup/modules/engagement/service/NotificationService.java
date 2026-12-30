package com.bandup.modules.engagement.service;

import com.bandup.modules.engagement.dto.request.ListNotificationsRequest;
import com.bandup.modules.engagement.dto.response.NotificationResponse;
import com.bandup.modules.engagement.enumType.NotificationType;

import org.springframework.data.domain.Page;

import java.time.Instant;
import java.util.UUID;

public interface NotificationService {
    /** The id is the one of what happened. Adds nothing when it is already there. */
    void addTest(
            UUID id,
            UUID authorId,
            NotificationType type,
            UUID testId,
            String title,
            String note,
            Instant occurredAt);

    /** As above. */
    void addDeck(
            UUID id,
            UUID ownerId,
            NotificationType type,
            UUID deckId,
            String title,
            String note,
            Instant occurredAt);

    /** As above, for many items at once. */
    void addPackage(
            UUID id,
            UUID senderId,
            NotificationType type,
            UUID packageId,
            String title,
            int itemCount,
            String note,
            Instant occurredAt);

    /** As above. The slug is null while the article is not public. */
    void addPost(
            UUID id,
            UUID authorId,
            NotificationType type,
            UUID postId,
            String postSlug,
            String title,
            String note,
            Instant occurredAt);

    /** Joins an unread one about the same place. Counts a comment once for each learner. */
    void addComment(
            UUID commentId,
            UUID userId,
            NotificationType type,
            UUID postId,
            String postSlug,
            UUID testId,
            String title,
            Instant occurredAt);

    /** As addTest. */
    void addPlanEnding(UUID id, UUID userId, String planName, Instant endsAt, Instant occurredAt);

    /** As above. */
    void addInvitation(
            UUID id,
            UUID userId,
            UUID roomId,
            String roomName,
            UUID inviterId,
            String inviterName,
            Instant endsAt,
            Instant occurredAt);

    /** As above. */
    void addStudyReminder(
            UUID id,
            UUID userId,
            UUID roomId,
            String roomName,
            String title,
            Instant startsAt,
            Instant occurredAt);

    /** What happened last comes first. */
    /** One more free speaking session. */
    void addSpeakingEarned(UUID id, UUID userId, Instant occurredAt);

    Page<NotificationResponse> list(UUID userId, ListNotificationsRequest request);

    long unread(UUID userId);

    /** NOT_FOUND for one of somebody else. */
    void markRead(UUID userId, UUID id);

    void markAllRead(UUID userId);

    /** Deletes what is older than 90 days. */
    void clear(Instant now);
}
