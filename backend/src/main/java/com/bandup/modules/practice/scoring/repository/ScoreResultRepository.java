package com.bandup.modules.practice.scoring.repository;

import com.bandup.modules.practice.scoring.entity.ScoreResult;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ScoreResultRepository extends JpaRepository<ScoreResult, UUID> {
    List<ScoreResult> findByAttemptIdAndSkillIsNotNullOrderById(UUID attemptId);

    List<ScoreResult> findByAttemptIdInAndSectionIsNullAndSkillIsNotNullOrderById(
            Collection<UUID> attemptIds);

    @EntityGraph(attributePaths = "section")
    List<ScoreResult> findByAttemptIdInAndSectionIsNotNull(Collection<UUID> attemptIds);

    /** The score of a whole mock exam. */
    Optional<ScoreResult> findByAttemptIdAndSkillIsNull(UUID attemptId);
}
