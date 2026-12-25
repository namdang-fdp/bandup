package com.bandup.modules.analytics.repository;

import com.bandup.modules.analytics.entity.ReportedScore;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface ReportedScoreRepository extends JpaRepository<ReportedScore, UUID> {
    /** What the learner said last about each exam. */
    @Query(
            """
            SELECT r FROM ReportedScore r
            WHERE r.userId = :userId
              AND r.reportedAt = (SELECT MAX(o.reportedAt) FROM ReportedScore o
                                  WHERE o.userId = r.userId AND o.examCode = r.examCode)
            """)
    List<ReportedScore> findCurrent(UUID userId);
}
