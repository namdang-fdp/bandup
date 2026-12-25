package com.bandup.modules.analytics.repository;

import com.bandup.modules.analytics.entity.SkillProgress;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SkillProgressRepository extends JpaRepository<SkillProgress, UUID> {
    List<SkillProgress> findByAttemptId(UUID attemptId);

    /** In the order the attempts were submitted. */
    List<SkillProgress> findByUserIdOrderByRecordedAtAscAttemptIdAsc(UUID userId);
}
