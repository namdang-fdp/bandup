package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.FocusSpan;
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

    @Query(
            "SELECT i FROM StudyInterval i WHERE i.announced = false AND i.endedAt < :before ORDER BY i.endedAt")
    List<StudyInterval> findSettled(Instant before, Limit limit);

    /** Also those that began before and reach into the time asked for. */
    @Query(
            """
            SELECT i.userId, i.startedAt, i.endedAt FROM StudyInterval i
            WHERE i.userId = :userId AND (i.endedAt IS NULL OR i.endedAt > :from)
            """)
    List<FocusSpan> findSpans(UUID userId, Instant from);

    /** Of who is in this room now, and only what they did in it. */
    @Query(
            """
            SELECT i.userId, i.startedAt, i.endedAt
            FROM StudyInterval i, StudySession s, RoomMember m
            WHERE s.id = i.studySessionId AND s.roomId = :roomId
              AND (i.endedAt IS NULL OR i.endedAt > :from)
              AND m.roomId = s.roomId AND m.userId = i.userId AND m.leftAt IS NULL
            """)
    List<FocusSpan> findSpansIn(UUID roomId, Instant from);

    /** Seconds of everybody in the stretches that began since. */
    @Query(
            """
            SELECT coalesce(sum(timestampdiff(SECOND, i.startedAt, coalesce(i.endedAt, :now))), 0)
            FROM StudyInterval i WHERE i.startedAt >= :from
            """)
    long sumSince(Instant from, Instant now);
}
