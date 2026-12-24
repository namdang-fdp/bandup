package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.ReviewLog;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface ReviewLogRepository extends JpaRepository<ReviewLog, UUID> {}
