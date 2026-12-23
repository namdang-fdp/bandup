package com.bandup.modules.content.catalog.repository;

import com.bandup.modules.content.catalog.entity.ExamTest;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;
import java.util.UUID;

public interface ExamTestRepository extends JpaRepository<ExamTest, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ExamTest> findLockedById(UUID id);
}
