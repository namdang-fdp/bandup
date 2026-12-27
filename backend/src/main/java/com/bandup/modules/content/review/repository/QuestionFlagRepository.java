package com.bandup.modules.content.review.repository;

import com.bandup.modules.content.review.dto.response.MyTestFlagResponse;
import com.bandup.modules.content.review.entity.OpenFlag;
import com.bandup.modules.content.review.entity.QuestionFlag;
import com.bandup.modules.content.review.enumType.FlagReason;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface QuestionFlagRepository extends JpaRepository<QuestionFlag, UUID> {
    /** Does nothing while the same report is open, also when two arrive at once. */
    @Modifying
    @Query(
            """
            INSERT INTO QuestionFlag (id, testId, questionId, reporterId, reason, note, status,
                                      createdAt)
            VALUES (:id, :testId, :questionId, :reporterId, :reason, :note, OPEN, :createdAt)
            ON CONFLICT DO NOTHING
            """)
    int insertOpen(
            UUID id,
            UUID testId,
            UUID questionId,
            UUID reporterId,
            FlagReason reason,
            String note,
            Instant createdAt);

    @Query(
            """
            SELECT f FROM QuestionFlag f
            WHERE f.reporterId = :reporterId
              AND f.testId = :testId
              AND f.questionId IS NOT DISTINCT FROM :questionId
              AND f.reason = :reason
              AND f.status = OPEN
            """)
    Optional<QuestionFlag> findOpen(
            UUID reporterId, UUID testId, UUID questionId, FlagReason reason);

    @Query("SELECT COUNT(t) > 0 FROM ExamTest t WHERE t.id = :testId AND t.createdBy = :userId")
    boolean isAuthor(UUID userId, UUID testId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<QuestionFlag> findLockedById(UUID id);

    @Modifying
    @Query(
            """
            UPDATE QuestionFlag f SET f.reporterId = NULL
            WHERE f.reporterId IS NOT NULL AND f.status <> OPEN AND f.resolvedAt < :before
            """)
    void forgetReportersClosedBefore(Instant before);

    /**
     * What may break the law comes first, then the oldest. The note is left out on tests of {@code
     * hiddenFrom}: authors do not read it. Only reports of learners: the table also has room for
     * computed ones, with reasons this enum does not know.
     */
    @Query(
            value =
                    """
                    SELECT
                        f.id, t.id, t.title, t.status, t.createdBy,
                        f.questionId, s.partCode, q.number, f.reason,
                        CASE WHEN t.createdBy = :hiddenFrom THEN NULL ELSE f.note END,
                        t.intakeItemId,
                        EXISTS (SELECT 1 FROM ExamTest newer
                                WHERE newer.derivedFromTestId = t.id
                                  AND newer.publishedAt IS NOT NULL),
                        f.createdAt
                    FROM QuestionFlag f
                    JOIN ExamTest t ON t.id = f.testId
                    LEFT JOIN Question q ON q.id = f.questionId
                    LEFT JOIN q.group g
                    LEFT JOIN g.section s
                    WHERE f.status = OPEN AND f.reporterId IS NOT NULL
                    ORDER BY CASE WHEN f.reason IN (COPYRIGHT, INAPPROPRIATE) THEN 0 ELSE 1 END,
                             f.createdAt, f.id
                    """,
            countQuery =
                    """
                    SELECT COUNT(f) FROM QuestionFlag f
                    WHERE f.status = OPEN AND f.reporterId IS NOT NULL
                    """)
    Page<OpenFlag> findOpen(UUID hiddenFrom, Pageable page);

    /** Says neither who reported nor how many did. In the order of the paper. */
    @Query(
            """
            SELECT f.questionId, s.partCode, q.number, f.reason
            FROM QuestionFlag f
            LEFT JOIN Question q ON q.id = f.questionId
            LEFT JOIN q.group g
            LEFT JOIN g.section s
            WHERE f.testId = :testId AND f.status = OPEN AND f.reporterId IS NOT NULL
            GROUP BY f.questionId, s.partCode, q.number, f.reason, s.orderIndex
            ORDER BY s.orderIndex NULLS FIRST, q.number, f.reason
            """)
    List<MyTestFlagResponse> findOpenOf(UUID testId);
}
