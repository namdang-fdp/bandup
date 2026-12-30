package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.AlleyGate;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;

public interface AlleyGateRepository extends JpaRepository<AlleyGate, Integer> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<AlleyGate> findLockedById(int id);
}
