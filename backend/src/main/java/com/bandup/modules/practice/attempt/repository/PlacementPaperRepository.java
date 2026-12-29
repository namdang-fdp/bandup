package com.bandup.modules.practice.attempt.repository;

import com.bandup.modules.practice.attempt.entity.PlacementPaper;
import com.bandup.modules.practice.enumType.Skill;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.UUID;

public interface PlacementPaperRepository extends JpaRepository<PlacementPaper, Skill> {
    @Modifying
    @Query("DELETE FROM PlacementPaper p WHERE p.testId IN :testIds")
    void deleteByTestIdIn(Collection<UUID> testIds);
}
