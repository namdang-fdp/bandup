package com.bandup.modules.content.importing.repository;

import com.bandup.modules.content.importing.entity.RunningAiWork;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.UUID;

public interface RunningAiWorkRepository extends JpaRepository<RunningAiWork, UUID> {
    /** Returns 0 when the user has work running, waiting for a transaction that is adding some. */
    @Modifying
    @Query(
            """
            INSERT INTO RunningAiWork (userId, jobId, startedAt)
            VALUES (:userId, :jobId, :now)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(UUID userId, UUID jobId, Instant now);

    @Modifying
    @Query("DELETE FROM RunningAiWork r WHERE r.jobId = :jobId")
    void end(UUID jobId);
}
