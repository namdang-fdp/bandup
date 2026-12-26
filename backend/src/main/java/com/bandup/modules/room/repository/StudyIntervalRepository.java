package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.StudyInterval;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StudyIntervalRepository extends JpaRepository<StudyInterval, UUID> {
    @Query(
            "SELECT i FROM StudyInterval i WHERE i.studySessionId = :sessionId AND i.endedAt IS NULL")
    Optional<StudyInterval> findOpen(UUID sessionId);

    List<StudyInterval> findByStudySessionId(UUID sessionId);

    /** Also those that began before and reach into the time asked for. */
    @Query(
            """
            SELECT i FROM StudyInterval i
            WHERE i.userId = :userId AND (i.endedAt IS NULL OR i.endedAt > :from)
            ORDER BY i.startedAt
            """)
    List<StudyInterval> findSince(UUID userId, Instant from);

    @Query(
            "SELECT i FROM StudyInterval i WHERE i.announced = false AND i.endedAt < :before ORDER BY i.endedAt")
    List<StudyInterval> findSettled(Instant before, Limit limit);
}
