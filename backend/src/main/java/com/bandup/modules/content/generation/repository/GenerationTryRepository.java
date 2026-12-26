package com.bandup.modules.content.generation.repository;

import com.bandup.modules.content.generation.entity.GenerationTry;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

public interface GenerationTryRepository extends JpaRepository<GenerationTry, UUID> {
    long countByUserIdAndCreatedAtGreaterThanEqual(UUID userId, Instant from);

    @Modifying
    @Transactional
    @Query("DELETE FROM GenerationTry t WHERE t.createdAt < :before")
    void deleteBefore(Instant before);
}
