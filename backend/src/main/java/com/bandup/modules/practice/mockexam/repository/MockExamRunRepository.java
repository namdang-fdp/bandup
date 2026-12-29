package com.bandup.modules.practice.mockexam.repository;

import com.bandup.modules.practice.mockexam.entity.MockExamRun;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface MockExamRunRepository extends JpaRepository<MockExamRun, UUID> {
    Optional<MockExamRun> findByAttemptId(UUID attemptId);

    @Query(
            """
            SELECT a.id FROM Attempt a
            WHERE a.userId = :userId
              AND a.mode = com.bandup.modules.practice.attempt.enumType.AttemptMode.MOCK_EXAM
              AND a.status = com.bandup.modules.practice.attempt.enumType.AttemptStatus.IN_PROGRESS
            """)
    Optional<UUID> findRunning(UUID userId);

    @Query(
            """
            SELECT a.testId FROM Attempt a
            WHERE a.userId = :userId
              AND a.mode = com.bandup.modules.practice.attempt.enumType.AttemptMode.MOCK_EXAM
              AND a.status = com.bandup.modules.practice.attempt.enumType.AttemptStatus.IN_PROGRESS
            """)
    Set<UUID> findRunningTests(UUID userId);

    /** Handed in, but the speaking part may still come. */
    @Query(
            """
            SELECT a.testId FROM MockExamRun r JOIN Attempt a ON a.id = r.attemptId
            WHERE a.userId = :userId
              AND r.speakingDeadlineAt > :now
              AND r.spokenAt IS NULL
              AND r.speakingSkippedAt IS NULL
            """)
    Set<UUID> findUnspokenTests(UUID userId, Instant now);

    /** The exam a part belongs to. */
    @Query("SELECT s.attempt.id FROM AttemptSection s WHERE s.id = :attemptSectionId")
    Optional<UUID> findExamOf(UUID attemptSectionId);

    @Modifying
    @Query(
            """
            UPDATE MockExamRun r
            SET r.currentSkill = NULL, r.sectionStartedAt = NULL, r.sectionDeadlineAt = NULL
            WHERE r.currentSkill IS NOT NULL
              AND r.attemptId IN (SELECT a.id FROM Attempt a WHERE a.testId IN :testIds)
            """)
    void stopOn(Collection<UUID> testIds);

    /** Exams with a part that ended before {@code time}, the longest wait first. */
    @Query(
            """
            SELECT r.attemptId FROM MockExamRun r
            WHERE r.currentSkill IS NOT NULL
              AND r.sectionDeadlineAt < :time
            ORDER BY r.sectionDeadlineAt
            """)
    List<UUID> findOverdue(Instant time, Limit limit);
}
