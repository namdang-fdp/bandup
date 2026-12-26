package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.StudyTask;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StudyTaskRepository extends JpaRepository<StudyTask, UUID> {
    Optional<StudyTask> findByIdAndUserId(UUID id, UUID userId);

    List<StudyTask> findByUserIdAndDayOrderByCreatedAt(UUID userId, LocalDate day);

    int countByUserIdAndDay(UUID userId, LocalDate day);

    /** Shown by whoever is still in the room. The range is wide enough for every time zone. */
    @Query(
            """
            SELECT t FROM StudyTask t
            WHERE t.roomId = :roomId AND t.day BETWEEN :from AND :to
              AND EXISTS (
                SELECT 1 FROM RoomMember m
                WHERE m.roomId = t.roomId AND m.userId = t.userId AND m.leftAt IS NULL)
            ORDER BY t.createdAt
            """)
    List<StudyTask> findShared(UUID roomId, LocalDate from, LocalDate to);

    @Modifying
    @Query("UPDATE StudyTask t SET t.roomId = NULL WHERE t.roomId = :roomId AND t.userId = :userId")
    void hide(UUID roomId, UUID userId);

    @Query(
            "SELECT count(t) FROM StudyTask t WHERE t.userId = :userId AND t.completedAt IS NOT NULL")
    long countDone(UUID userId);
}
