package com.bandup.modules.practice.scoring.repository;

import com.bandup.modules.practice.scoring.entity.AiGrading;
import com.bandup.modules.practice.scoring.enumType.GradingStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AiGradingRepository extends JpaRepository<AiGrading, UUID> {
    /** At most one, see uq_ai_grading_live_answer. */
    Optional<AiGrading> findByAnswerIdAndStatusNot(UUID answerId, GradingStatus status);

    /** Oldest first. */
    @Query(
            """
            SELECT g FROM AiGrading g
            JOIN FETCH g.answer a
            WHERE a.section.attempt.id = :attemptId
            ORDER BY g.id
            """)
    List<AiGrading> findByAttempt(UUID attemptId);

    /** The first of a result and a timeout wins; the other then sees that it is too late. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<AiGrading> findLockedById(UUID id);

    @Query(
            """
            SELECT g.id FROM AiGrading g
            WHERE g.kind = WRITING AND g.status = :status AND g.requestedAt < :before
            """)
    List<UUID> findIdsRequestedBefore(GradingStatus status, Instant before);
}
