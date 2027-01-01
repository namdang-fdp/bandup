package com.bandup.modules.practice.listening.repository;

import com.bandup.modules.practice.listening.entity.Clip;
import com.bandup.modules.practice.listening.entity.ClipState;
import com.bandup.modules.practice.listening.enumType.ClipSource;
import com.bandup.modules.practice.listening.enumType.ClipTiming;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClipRepository extends JpaRepository<Clip, UUID> {
    @Query("SELECT c.sourceId, c.sourceVersion, c.open FROM Clip c")
    List<ClipState> findStates();

    Optional<Clip> findByIdAndOpenTrue(UUID id);

    List<Clip> findByTimingAndOpenTrue(ClipTiming timing);

    /** A clip that still waits for its times comes later: preparing it is the longer work. */
    @Query(
            """
            SELECT c FROM Clip c
            WHERE c.open
              AND c.timing <> ClipTiming.WAITING
              AND c.translationTries < :maxTries
              AND EXISTS (
                SELECT 1 FROM ClipSentence s
                WHERE s.clipId = c.id
                  AND s.translation IS NULL
              )
            """)
    List<Clip> findUntranslated(int maxTries);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<Clip> findLockedBySourceId(UUID sourceId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Clip> findLockedById(UUID id);

    /** Learners may hold this together; it keeps the sentences from being replaced meanwhile. */
    @Lock(LockModeType.PESSIMISTIC_READ)
    Optional<Clip> findSharedById(UUID id);

    /** Newest first. Null filters match everything. */
    @Query(
            """
            SELECT c FROM Clip c
            WHERE c.open
              AND (:source IS NULL OR c.source = :source)
              AND (:topic IS NULL OR c.topic = :topic)
              AND (:level IS NULL OR c.level = :level)
            ORDER BY c.publishedAt DESC, c.sourceId DESC, c.partCode, c.id DESC
            """)
    Page<Clip> findOpen(ClipSource source, String topic, String level, Pageable page);

    /** As findOpen, but only what the learner practised, the latest first. */
    @Query(
            value =
                    """
                    SELECT c FROM Clip c
                    WHERE c.open
                      AND (:source IS NULL OR c.source = :source)
                      AND (:topic IS NULL OR c.topic = :topic)
                      AND (:level IS NULL OR c.level = :level)
                      AND EXISTS (
                        SELECT 1 FROM SentencePractice p
                        WHERE p.userId = :userId AND p.clipId = c.id
                      )
                    ORDER BY (
                      SELECT MAX(p.updatedAt) FROM SentencePractice p
                      WHERE p.userId = :userId AND p.clipId = c.id
                    ) DESC, c.id DESC
                    """,
            countQuery =
                    """
                    SELECT COUNT(c) FROM Clip c
                    WHERE c.open
                      AND (:source IS NULL OR c.source = :source)
                      AND (:topic IS NULL OR c.topic = :topic)
                      AND (:level IS NULL OR c.level = :level)
                      AND EXISTS (
                        SELECT 1 FROM SentencePractice p
                        WHERE p.userId = :userId AND p.clipId = c.id
                      )
                    """)
    Page<Clip> findPractised(
            UUID userId, ClipSource source, String topic, String level, Pageable page);
}
