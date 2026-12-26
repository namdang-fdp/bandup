package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.CallHidden;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Set;
import java.util.UUID;

public interface CallHiddenRepository extends JpaRepository<CallHidden, CallHidden.Key> {
    @Query("SELECT h.hiddenId FROM CallHidden h WHERE h.userId = :userId")
    Set<UUID> findHidden(UUID userId);
}
