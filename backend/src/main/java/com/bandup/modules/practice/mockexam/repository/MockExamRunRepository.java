package com.bandup.modules.practice.mockexam.repository;

import com.bandup.modules.practice.mockexam.entity.MockExamRun;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MockExamRunRepository extends JpaRepository<MockExamRun, UUID> {
    Optional<MockExamRun> findByAttemptId(UUID attemptId);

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
