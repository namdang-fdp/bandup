package com.bandup.modules.analytics.repository;

import com.bandup.modules.analytics.entity.UserBaseline;
import com.bandup.modules.analytics.enumType.Skill;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface UserBaselineRepository extends JpaRepository<UserBaseline, UUID> {
    Optional<UserBaseline> findByUserIdAndSkillAndQuestionType(
            UUID userId, Skill skill, String questionType);
}
