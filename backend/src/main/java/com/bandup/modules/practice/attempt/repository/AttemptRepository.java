package com.bandup.modules.practice.attempt.repository;

import com.bandup.modules.practice.attempt.entity.Attempt;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;
import java.util.UUID;

/** Always asks for the owner, so another learner's attempt looks like an unknown id. */
public interface AttemptRepository extends JpaRepository<Attempt, UUID> {
    Optional<Attempt> findByIdAndUserId(UUID id, UUID userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Attempt> findLockedByIdAndUserId(UUID id, UUID userId);
}
