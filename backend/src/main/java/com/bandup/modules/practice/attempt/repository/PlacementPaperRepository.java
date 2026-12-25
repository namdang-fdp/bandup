package com.bandup.modules.practice.attempt.repository;

import com.bandup.modules.practice.attempt.entity.PlacementPaper;
import com.bandup.modules.practice.enumType.Skill;

import org.springframework.data.jpa.repository.JpaRepository;

public interface PlacementPaperRepository extends JpaRepository<PlacementPaper, Skill> {}
