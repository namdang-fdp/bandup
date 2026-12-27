package com.bandup.modules.practice.speaking.repository;

import com.bandup.modules.practice.speaking.entity.Examiner;
import com.bandup.modules.practice.speaking.enumType.ExaminerStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExaminerRepository extends JpaRepository<Examiner, UUID> {
    /** Shared ones first, then the learner's own, each in the order they were made. */
    @Query(
            """
            SELECT e FROM Examiner e
            WHERE e.shared OR e.ownerId = :userId
            ORDER BY e.shared DESC, e.id
            """)
    List<Examiner> findVisible(UUID userId);

    Optional<Examiner> findByIdAndOwnerId(UUID id, UUID ownerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Examiner> findLockedById(UUID id);

    int countByOwnerId(UUID ownerId);

    /** Faces without a picture, unless it failed too often or may still be on its way. */
    @Query(
            """
            SELECT e.id FROM Examiner e
            WHERE e.status = ExaminerStatus.READY AND e.portraitKey IS NULL AND e.portraitTries < :tries
              AND e.updatedAt < :before
            """)
    List<UUID> findIdsWithoutPortrait(int tries, Instant before);

    @Query("SELECT e.id FROM Examiner e WHERE e.status = :status AND e.createdAt < :before")
    List<UUID> findIdsCreatedBefore(ExaminerStatus status, Instant before);
}
