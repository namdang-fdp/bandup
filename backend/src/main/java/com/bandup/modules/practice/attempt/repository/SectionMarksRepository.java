package com.bandup.modules.practice.attempt.repository;

import com.bandup.modules.practice.attempt.entity.SectionMarks;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SectionMarksRepository extends JpaRepository<SectionMarks, UUID> {
    Optional<SectionMarks> findByAttemptSectionId(UUID attemptSectionId);

    List<SectionMarks> findByAttemptSectionIdIn(Collection<UUID> attemptSectionIds);
}
