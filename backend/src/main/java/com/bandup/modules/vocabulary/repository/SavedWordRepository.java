package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.SavedWord;
import com.bandup.modules.vocabulary.enumType.SavedWordStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SavedWordRepository extends JpaRepository<SavedWord, UUID> {
    @EntityGraph(attributePaths = "item.deck")
    List<SavedWord> findByAttemptId(UUID attemptId);

    /** The first of an answer, a timeout and the learner wins. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<SavedWord> findLockedByAttemptIdAndStatusOrderById(UUID attemptId, SavedWordStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<SavedWord> findLockedByIdAndOwnerId(UUID id, UUID ownerId);

    long countByOwnerIdAndAskedAtGreaterThanEqual(UUID ownerId, Instant from);

    long countByAskedAtGreaterThanEqual(Instant from);

    @Query(
            """
            SELECT DISTINCT w.attemptId FROM SavedWord w
            WHERE w.status = WAITING AND w.askedAt < :before
            """)
    List<UUID> findAttemptsAskedBefore(Instant before);
}
