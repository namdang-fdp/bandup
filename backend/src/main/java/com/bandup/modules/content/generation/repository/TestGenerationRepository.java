package com.bandup.modules.content.generation.repository;

import com.bandup.modules.content.generation.entity.TestGeneration;
import com.bandup.modules.content.generation.enumType.GenerationStatus;
import com.bandup.modules.content.generation.enumType.GenerationStep;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TestGenerationRepository extends JpaRepository<TestGeneration, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<TestGeneration> findLockedById(UUID id);

    Optional<TestGeneration> findByIdAndRequestedBy(UUID id, UUID requestedBy);

    Optional<TestGeneration> findFirstByRequestedByAndStatusInOrderByIdDesc(
            UUID requestedBy, Collection<GenerationStatus> statuses);

    Optional<TestGeneration> findByTestId(UUID testId);

    /** Returns 0 when the generation is no longer running. Every step shows that it is alive. */
    @Modifying
    @Transactional
    @Query(
            """
            UPDATE TestGeneration g
            SET g.step = :step, g.stepsDone = :done, g.stepsTotal = :total, g.updatedAt = :now
            WHERE g.id = :id AND g.status = RUNNING
            """)
    int progress(UUID id, GenerationStep step, int done, int total, Instant now);

    @Query("SELECT g.id FROM TestGeneration g WHERE g.status = RUNNING AND g.updatedAt < :before")
    List<UUID> findIdsHangingSince(Instant before);

    @Modifying
    @Query("DELETE FROM TestGeneration g WHERE g.requestedBy = :userId AND g.status = FAILED")
    void deleteFailedOf(UUID userId);

    /** Failed ones nobody tried again, and those whose draft is gone. */
    @Modifying
    @Transactional
    @Query(
            """
            DELETE FROM TestGeneration g
            WHERE g.status = FAILED AND g.updatedAt < :before
               OR g.status = COMPLETED AND g.testId IS NULL
            """)
    void deleteUseless(Instant before);

    /** Nobody checks a published test any more. */
    @Modifying
    @Transactional
    @Query(
            """
            UPDATE TestGeneration g SET g.marks = NULL
            WHERE g.marks IS NOT NULL
              AND g.testId IN (SELECT t.id FROM ExamTest t WHERE t.status IN (PUBLISHED, ARCHIVED))
            """)
    void forgetMarksOfPublishedTests();
}
