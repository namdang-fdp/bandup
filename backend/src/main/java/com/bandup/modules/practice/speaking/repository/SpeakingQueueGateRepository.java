package com.bandup.modules.practice.speaking.repository;

import com.bandup.modules.practice.speaking.entity.SpeakingQueueGate;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;

public interface SpeakingQueueGateRepository extends JpaRepository<SpeakingQueueGate, Integer> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<SpeakingQueueGate> findLockedById(int id);
}
