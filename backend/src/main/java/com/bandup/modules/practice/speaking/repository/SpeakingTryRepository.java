package com.bandup.modules.practice.speaking.repository;

import com.bandup.modules.practice.scoring.enumType.GradingStatus;
import com.bandup.modules.practice.speaking.entity.SpeakingTry;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpeakingTryRepository extends JpaRepository<SpeakingTry, UUID> {
    /** Oldest first. */
    @EntityGraph(attributePaths = "answer")
    List<SpeakingTry> findByAnswerSessionIdOrderById(UUID sessionId);

    @EntityGraph(attributePaths = "answer")
    List<SpeakingTry> findByAnswerIdOrderById(UUID answerId);

    /** The first of a result and a timeout wins; the other then sees that it is too late. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<SpeakingTry> findLockedById(UUID id);

    List<SpeakingTry> findByRecordingExpiresAtBefore(Instant now, Limit limit);

    /** Only these columns, as the try may be heard at this moment. */
    @Transactional
    @Modifying
    @Query(
            "UPDATE SpeakingTry t SET t.recordingKey = NULL, t.recordingExpiresAt = NULL WHERE t.id = :id")
    void forgetRecording(UUID id);

    @Query("SELECT t.id FROM SpeakingTry t WHERE t.status = :status AND t.createdAt < :before")
    List<UUID> findIdsCreatedBefore(GradingStatus status, Instant before);
}
