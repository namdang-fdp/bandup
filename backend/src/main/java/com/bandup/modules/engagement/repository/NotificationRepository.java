package com.bandup.modules.engagement.repository;

import com.bandup.modules.engagement.entity.Notification;
import com.bandup.modules.engagement.enumType.NotificationType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.UUID;

public interface NotificationRepository extends JpaRepository<Notification, UUID> {
    /** Not save(), which would make a row that was already read unread again. */
    @Modifying
    @Query(
            """
            INSERT INTO Notification (id, userId, type, testId, title, note, occurredAt)
            VALUES (:id, :userId, :type, :testId, :title, :note, :occurredAt)
            ON CONFLICT DO NOTHING
            """)
    int insertAboutTest(
            UUID id,
            UUID userId,
            NotificationType type,
            UUID testId,
            String title,
            String note,
            Instant occurredAt);

    @Modifying
    @Query(
            """
            INSERT INTO Notification (id, userId, type, deckId, title, note, occurredAt)
            VALUES (:id, :userId, :type, :deckId, :title, :note, :occurredAt)
            ON CONFLICT DO NOTHING
            """)
    int insertAboutDeck(
            UUID id,
            UUID userId,
            NotificationType type,
            UUID deckId,
            String title,
            String note,
            Instant occurredAt);

    @Modifying
    @Query(
            """
            INSERT INTO Notification (id, userId, type, packageId, title, itemCount, note, occurredAt)
            VALUES (:id, :userId, :type, :packageId, :title, :itemCount, :note, :occurredAt)
            ON CONFLICT DO NOTHING
            """)
    int insertAboutPackage(
            UUID id,
            UUID userId,
            NotificationType type,
            UUID packageId,
            String title,
            int itemCount,
            String note,
            Instant occurredAt);

    @Modifying
    @Query(
            """
            INSERT INTO Notification (id, userId, type, planName, endsAt, occurredAt)
            VALUES (:id, :userId, PLAN_ENDING, :planName, :endsAt, :occurredAt)
            ON CONFLICT DO NOTHING
            """)
    int insertAboutPlan(UUID id, UUID userId, String planName, Instant endsAt, Instant occurredAt);

    @Modifying
    @Query(
            """
            INSERT INTO Notification (id, userId, type, postId, postSlug, title, note, occurredAt)
            VALUES (:id, :userId, :type, :postId, :postSlug, :title, :note, :occurredAt)
            ON CONFLICT DO NOTHING
            """)
    int insertAboutPost(
            UUID id,
            UUID userId,
            NotificationType type,
            UUID postId,
            String postSlug,
            String title,
            String note,
            Instant occurredAt);

    /** Does nothing while the learner has an unread one about comments at the same place. */
    @Modifying
    @Query(
            """
            INSERT INTO Notification (id, userId, type, postId, postSlug, testId, title, occurredAt)
            VALUES (:id, :userId, :type, :postId, :postSlug, :testId, :title, :occurredAt)
            ON CONFLICT DO NOTHING
            """)
    int insertAboutComment(
            UUID id,
            UUID userId,
            NotificationType type,
            UUID postId,
            String postSlug,
            UUID testId,
            String title,
            Instant occurredAt);

    /** Counts one more comment in the unread one. */
    @Modifying
    @Query(
            """
            UPDATE Notification n
            SET n.amount = n.amount + 1,
                n.title = :title,
                n.postSlug = :postSlug,
                n.occurredAt = greatest(n.occurredAt, :occurredAt)
            WHERE n.userId = :userId AND n.type = :type AND n.readAt IS NULL
              AND n.postId IS NOT DISTINCT FROM :postId
              AND n.testId IS NOT DISTINCT FROM :testId
            """)
    int addComment(
            UUID userId,
            NotificationType type,
            UUID postId,
            String postSlug,
            UUID testId,
            String title,
            Instant occurredAt);

    @Modifying
    @Query(
            """
            INSERT INTO Notification (id, userId, type, roomId, roomName, personId, personName, endsAt, occurredAt)
            VALUES (:id, :userId, ROOM_INVITATION, :roomId, :roomName, :inviterId, :inviterName, :endsAt, :occurredAt)
            ON CONFLICT DO NOTHING
            """)
    int insertInvitation(
            UUID id,
            UUID userId,
            UUID roomId,
            String roomName,
            UUID inviterId,
            String inviterName,
            Instant endsAt,
            Instant occurredAt);

    @Modifying
    @Query(
            """
            INSERT INTO Notification (id, userId, type, roomId, roomName, title, startsAt, occurredAt)
            VALUES (:id, :userId, STUDY_REMINDER, :roomId, :roomName, :title, :startsAt, :occurredAt)
            ON CONFLICT DO NOTHING
            """)
    int insertStudyReminder(
            UUID id,
            UUID userId,
            UUID roomId,
            String roomName,
            String title,
            Instant startsAt,
            Instant occurredAt);

    @Modifying
    @Query(
            """
            INSERT INTO Notification (id, userId, type, occurredAt)
            VALUES (:id, :userId, SPEAKING_EARNED, :occurredAt)
            ON CONFLICT DO NOTHING
            """)
    int insertAboutSpeaking(UUID id, UUID userId, Instant occurredAt);

    Page<Notification> findByUserIdOrderByOccurredAtDescIdDesc(UUID userId, Pageable page);

    long countByUserIdAndReadAtIsNull(UUID userId);

    boolean existsByIdAndUserId(UUID id, UUID userId);

    /** A null id means all of them. */
    @Modifying
    @Query(
            """
            UPDATE Notification n SET n.readAt = :now
            WHERE n.userId = :userId AND n.readAt IS NULL AND (:id IS NULL OR n.id = :id)
            """)
    int markRead(UUID userId, UUID id, Instant now);

    @Modifying
    @Query("DELETE FROM Notification n WHERE n.occurredAt < :before")
    int deleteBefore(Instant before);
}
