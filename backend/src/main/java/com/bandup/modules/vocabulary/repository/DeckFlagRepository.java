package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.DeckFlag;
import com.bandup.modules.vocabulary.entity.OpenDeckFlag;
import com.bandup.modules.vocabulary.enumType.DeckFlagReason;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface DeckFlagRepository extends JpaRepository<DeckFlag, UUID> {
    /** Does nothing while the same report is open, also when two arrive at once. */
    @Modifying
    @Query(
            """
            INSERT INTO DeckFlag (id, deckId, reporterId, reason, note, status, createdAt)
            VALUES (:id, :deckId, :reporterId, :reason, :note, OPEN, :createdAt)
            ON CONFLICT DO NOTHING
            """)
    int insertOpen(
            UUID id,
            UUID deckId,
            UUID reporterId,
            DeckFlagReason reason,
            String note,
            Instant createdAt);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<DeckFlag> findLockedById(UUID id);

    @Modifying
    @Query(
            """
            UPDATE DeckFlag f SET f.reporterId = NULL
            WHERE f.reporterId IS NOT NULL AND f.status <> OPEN AND f.resolvedAt < :before
            """)
    void forgetReportersClosedBefore(Instant before);

    /** What may break the law comes first, then the oldest. A deck was public once, or is. */
    @Query(
            value =
                    """
                    SELECT f.id, d.id, s.title, s.status, d.ownerId, f.reason, f.note,
                           d.intakeItemId, f.createdAt
                    FROM DeckFlag f
                    JOIN Deck d ON d.id = f.deckId
                    JOIN DeckSubmission s ON s.deck = d AND s.status <> IN_REVIEW
                    WHERE f.status = OPEN
                    ORDER BY CASE WHEN f.reason IN (COPYRIGHT, INAPPROPRIATE) THEN 0 ELSE 1 END,
                             f.createdAt, f.id
                    """,
            countQuery = "SELECT COUNT(f) FROM DeckFlag f WHERE f.status = OPEN")
    Page<OpenDeckFlag> findOpen(Pageable page);
}
