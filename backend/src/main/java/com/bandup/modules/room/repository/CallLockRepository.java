package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.CallLock;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface CallLockRepository extends JpaRepository<CallLock, UUID> {}
