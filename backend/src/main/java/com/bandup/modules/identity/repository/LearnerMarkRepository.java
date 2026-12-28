package com.bandup.modules.identity.repository;

import com.bandup.modules.identity.entity.LearnerMark;
import com.bandup.modules.identity.entity.LearnerMarkId;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface LearnerMarkRepository extends JpaRepository<LearnerMark, LearnerMarkId> {
    List<LearnerMark> findByIdUserId(UUID userId);
}
