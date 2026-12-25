package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.IdeaExercise;
import com.bandup.modules.vocabulary.entity.IdeaLatest;
import com.bandup.modules.vocabulary.enumType.IdeaStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface IdeaExerciseRepository extends JpaRepository<IdeaExercise, UUID> {
    @EntityGraph(attributePaths = {"question", "terms.item"})
    Optional<IdeaExercise> findByIdAndUserId(UUID id, UUID userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<IdeaExercise> findLockedByIdAndUserId(UUID id, UUID userId);

    /** The first of a result and a timeout wins; the other then sees that it is too late. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<IdeaExercise> findLockedById(UUID id);

    boolean existsByUserIdAndStatus(UUID userId, IdeaStatus status);

    long countByUserIdAndCreatedAtGreaterThanEqualAndStatusNot(
            UUID userId, Instant from, IdeaStatus status);

    long countByCreatedAtGreaterThanEqual(Instant from);

    /** One for each question that the learner has answered. */
    @Query(
            """
            SELECT e.question.id, e.id, e.status, e.createdAt,
                   (SELECT COUNT(t) FROM MissingTerm t WHERE t.exercise = e)
            FROM IdeaExercise e
            WHERE e.id IN (SELECT MAX(own.id)
                           FROM IdeaExercise own
                           WHERE own.userId = :userId
                           GROUP BY own.question.id)
            """)
    List<IdeaLatest> findLatest(UUID userId);

    @Query("SELECT e.id FROM IdeaExercise e WHERE e.status = :status AND e.createdAt < :before")
    List<UUID> findIdsCreatedBefore(IdeaStatus status, Instant before);
}
