package com.bandup.modules.engagement.repository;

import com.bandup.modules.engagement.entity.LearnerBadge;
import com.bandup.modules.engagement.enumType.Badge;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface LearnerBadgeRepository extends JpaRepository<LearnerBadge, LearnerBadge.Key> {
    List<LearnerBadge> findByUserId(UUID userId);

    @Modifying
    @Query(
            """
            INSERT INTO LearnerBadge (userId, code, earnedOn) VALUES (:userId, :code, :today)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(UUID userId, Badge code, LocalDate today);
}
