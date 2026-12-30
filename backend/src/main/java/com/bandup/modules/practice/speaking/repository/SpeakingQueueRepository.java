package com.bandup.modules.practice.speaking.repository;

import com.bandup.modules.practice.speaking.entity.SpeakingQueueEntry;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpeakingQueueRepository extends JpaRepository<SpeakingQueueEntry, UUID> {
    /** Everybody who waits or is called. */
    List<SpeakingQueueEntry> findByEnteredAtIsNull();

    Optional<SpeakingQueueEntry> findByUserIdAndEnteredAtIsNull(UUID userId);

    List<SpeakingQueueEntry> findByUserIdInAndEnteredAtIsNull(Collection<UUID> userIds);

    boolean existsByEnteredAtIsNull();

    /** Until when each of these sessions counts for its mock exam. Others are left out. */
    @Query(
            """
            SELECT r.speakingSessionId, r.speakingDeadlineAt FROM MockExamRun r
            WHERE r.speakingSessionId IN :sessionIds AND r.speakingDeadlineAt IS NOT NULL
            """)
    List<Object[]> findExamDeadlines(Collection<UUID> sessionIds);

    /** Session and exam, for those that belong to a mock exam. */
    @Query(
            """
            SELECT r.speakingSessionId, r.attemptId FROM MockExamRun r
            WHERE r.speakingSessionId IN :sessionIds
            """)
    List<Object[]> findExams(Collection<UUID> sessionIds);

    /** After a restart nobody is connected yet. */
    @Modifying
    @Query("UPDATE SpeakingQueueEntry q SET q.absentSince = :now WHERE q.absentSince IS NULL")
    int markAllAbsent(Instant now);
}
