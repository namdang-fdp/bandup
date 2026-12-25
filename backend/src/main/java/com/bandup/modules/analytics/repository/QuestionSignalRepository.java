package com.bandup.modules.analytics.repository;

import com.bandup.modules.analytics.entity.QuestionSignal;
import com.bandup.modules.analytics.enumType.Skill;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface QuestionSignalRepository extends JpaRepository<QuestionSignal, UUID> {
    List<QuestionSignal> findByAttemptId(UUID attemptId);

    List<QuestionSignal> findByUserId(UUID userId);

    /** Known times for a type of question in the attempts submitted before {@code before}. */
    @Query(
            """
            SELECT s.totalTimeMs FROM QuestionSignal s
            JOIN AttemptAnalysis a ON a.attemptId = s.attemptId
            WHERE s.userId = :userId
              AND s.skill = :skill
              AND s.questionType = :questionType
              AND s.totalTimeMs IS NOT NULL
              AND a.submittedAt < :before
            """)
    List<Integer> findTimes(UUID userId, Skill skill, String questionType, Instant before);
}
