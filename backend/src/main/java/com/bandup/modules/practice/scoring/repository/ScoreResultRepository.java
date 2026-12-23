package com.bandup.modules.practice.scoring.repository;

import com.bandup.modules.practice.scoring.entity.ScoreResult;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ScoreResultRepository extends JpaRepository<ScoreResult, UUID> {
    List<ScoreResult> findByAttemptIdOrderById(UUID attemptId);

    List<ScoreResult> findByAttemptIdInAndSectionIsNullOrderById(Collection<UUID> attemptIds);
}
