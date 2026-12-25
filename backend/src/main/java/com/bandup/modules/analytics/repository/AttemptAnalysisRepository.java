package com.bandup.modules.analytics.repository;

import com.bandup.modules.analytics.entity.AttemptAnalysis;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface AttemptAnalysisRepository extends JpaRepository<AttemptAnalysis, UUID> {
    Optional<AttemptAnalysis> findByAttemptIdAndUserId(UUID attemptId, UUID userId);

    /** Everything that writes about an attempt starts here, so it takes turns. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<AttemptAnalysis> findLockedByAttemptId(UUID attemptId);

    /** In the order they were submitted. */
    List<AttemptAnalysis> findByUserIdAndComputedAtNotNullOrderBySubmittedAtAscAttemptIdAsc(
            UUID userId);

    @Query(
            "SELECT a.attemptId FROM AttemptAnalysis a"
                    + " WHERE a.attemptId IN :ids AND a.computedAt IS NOT NULL")
    Set<UUID> findComputedIds(Collection<UUID> ids);
}
