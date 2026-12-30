package com.bandup.modules.practice.speaking.repository;

import com.bandup.modules.practice.scoring.enumType.GradingStatus;
import com.bandup.modules.practice.speaking.entity.SpeakingGrading;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpeakingGradingRepository extends JpaRepository<SpeakingGrading, UUID> {
    /** Every try, oldest first. */
    @Query("SELECT g FROM SpeakingGrading g WHERE g.session.id IN :sessionIds ORDER BY g.id")
    List<SpeakingGrading> findBySessions(Collection<UUID> sessionIds);

    /** The first of a result and a timeout wins; the other then sees that it is too late. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<SpeakingGrading> findLockedById(UUID id);

    List<SpeakingGrading> findByAnswersRequestedAtBefore(Instant before);

    @Query(
            "SELECT g.id FROM SpeakingGrading g WHERE g.status = :status AND g.requestedAt < :before")
    List<UUID> findIdsRequestedBefore(GradingStatus status, Instant before);
}
