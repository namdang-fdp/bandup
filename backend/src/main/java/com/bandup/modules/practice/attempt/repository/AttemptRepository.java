package com.bandup.modules.practice.attempt.repository;

import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.attempt.entity.TakenPart;
import com.bandup.modules.practice.attempt.enumType.AttemptMode;
import com.bandup.modules.practice.attempt.enumType.AttemptStatus;
import com.bandup.modules.practice.enumType.Skill;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/** Learners' requests always name the owner, so another's attempt looks like an unknown id. */
public interface AttemptRepository extends JpaRepository<Attempt, UUID> {
    Optional<Attempt> findByIdAndUserId(UUID id, UUID userId);

    @Query("SELECT a.mode FROM Attempt a WHERE a.id = :id AND a.userId = :userId")
    Optional<AttemptMode> findMode(UUID id, UUID userId);

    /** Newest first. A null testId, skill or mode matches everything. */
    @Query(
            """
            SELECT a FROM Attempt a
            WHERE a.userId = :userId
              AND a.status IN :statuses
              AND (:testId IS NULL OR a.testId = :testId)
              AND (:skill IS NULL
                   OR EXISTS (SELECT 1 FROM AttemptSection s
                              WHERE s.attempt = a AND s.skill = :skill))
              AND (:mode IS NULL OR a.mode = :mode)
            ORDER BY a.id DESC
            """)
    Page<Attempt> findMine(
            UUID userId,
            Collection<AttemptStatus> statuses,
            UUID testId,
            Skill skill,
            AttemptMode mode,
            Pageable page);

    /** Newest first. */
    List<Attempt> findByUserIdAndModeOrderByIdDesc(UUID userId, AttemptMode mode);

    boolean existsByUserIdAndTestIdAndSubmittedAtNotNull(UUID userId, UUID testId);

    @Query(
            """
            SELECT DISTINCT s.partCode FROM AttemptSection s
            WHERE s.attempt.userId = :userId
              AND s.attempt.testId IN :testIds
              AND s.attempt.submittedAt IS NOT NULL
              AND s.submittedAt IS NOT NULL
            """)
    Set<String> findSubmittedParts(UUID userId, Collection<UUID> testIds);

    /** Newest first. */
    @Query(
            """
            SELECT a.id, a.testId, s.sectionId, s.partCode, a.submittedAt FROM AttemptSection s
            JOIN s.attempt a
            WHERE a.userId = :userId
              AND a.submittedAt IS NOT NULL
              AND s.submittedAt IS NOT NULL
            ORDER BY a.submittedAt DESC, a.id DESC
            """)
    List<TakenPart> findTakenParts(UUID userId);

    /** Newest first. */
    @Query(
            """
            SELECT a.id, a.testId, s.sectionId, s.partCode, a.submittedAt FROM AttemptSection s
            JOIN s.attempt a
            WHERE a.userId = :userId
              AND a.testId IN :testIds
              AND a.submittedAt <= :time
              AND s.submittedAt IS NOT NULL
            ORDER BY a.submittedAt DESC, a.id DESC
            """)
    List<TakenPart> findTakenBefore(UUID userId, Collection<UUID> testIds, Instant time);

    /** Parts of attempts that go on now. */
    @Query(
            """
            SELECT a.id, a.testId, s.sectionId, s.partCode, a.submittedAt FROM AttemptSection s
            JOIN s.attempt a
            WHERE a.userId = :userId AND a.status = IN_PROGRESS
            """)
    List<TakenPart> findOpenParts(UUID userId);

    boolean existsByUserIdAndTestIdInAndSubmittedAtBefore(
            UUID userId, Collection<UUID> testIds, Instant time);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Attempt> findLockedByIdAndUserId(UUID id, UUID userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<Attempt> findLockedByTestIdInAndStatus(Collection<UUID> testIds, AttemptStatus status);

    /** For jobs, which act for nobody. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Attempt> findLockedById(UUID id);

    @Query(
            """
            SELECT a.id FROM Attempt a
            WHERE a.submittedAt IS NOT NULL
              AND a.id > :after
            ORDER BY a.id
            """)
    List<UUID> findSubmittedIds(UUID after, Limit limit);
}
