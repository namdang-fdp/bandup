package com.bandup.modules.practice.speaking.repository;

import com.bandup.modules.practice.speaking.entity.SpeakingSession;
import com.bandup.modules.practice.speaking.enumType.SpeakingStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpeakingSessionRepository extends JpaRepository<SpeakingSession, UUID> {
    Optional<SpeakingSession> findByIdAndUserId(UUID id, UUID userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<SpeakingSession> findLockedById(UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<SpeakingSession> findLockedByIdAndUserId(UUID id, UUID userId);

    /** At most one, see uq_speaking_session_open_user. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<SpeakingSession> findLockedByUserIdAndStatusIn(
            UUID userId, Collection<SpeakingStatus> statuses);

    /** Of two exchanges at once the second waits, and then finds that the ticket is gone. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<SpeakingSession> findLockedByTicketHash(String ticketHash);

    Page<SpeakingSession> findByUserIdAndAttemptSectionIdIsNullOrderByIdDesc(
            UUID userId, Pageable page);

    boolean existsByIdAndUserId(UUID id, UUID userId);

    long countByStatus(SpeakingStatus status);

    boolean existsByStatusAndFreeKeyTrue(SpeakingStatus status);

    /** Whether a room on another side has the free key. Never while there is one side. */
    @Query(
            """
            SELECT count(s) > 0 FROM SpeakingSession s
            WHERE s.status = :status AND s.freeKey AND s.side <> :side
            """)
    boolean existsByStatusAndFreeKeyTrueAndSideNot(SpeakingStatus status, String side);

    List<SpeakingSession> findByStatus(SpeakingStatus status);

    /** Who of these spoke to the end since then. */
    @Query(
            """
            SELECT DISTINCT s.userId FROM SpeakingSession s
            WHERE s.userId IN :userIds AND s.endedAt > :since
                AND s.endReason IN (COMPLETED, TIME_UP)
            """)
    List<UUID> findFinished(Collection<UUID> userIds, Instant since);

    /**
     * Created but never entered and not waiting for a place, or live for longer than any session
     * may be.
     */
    @Query(
            """
            SELECT s.id FROM SpeakingSession s
            WHERE s.status = CREATED AND s.createdAt < :created
                AND NOT EXISTS (
                  SELECT 1 FROM SpeakingQueueEntry q WHERE q.sessionId = s.id)
               OR s.status = LIVE AND s.startedAt < :started
            """)
    List<UUID> findForgotten(Instant created, Instant started);
}
