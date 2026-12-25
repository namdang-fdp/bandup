package com.bandup.modules.identity.repository;

import com.bandup.modules.identity.entity.AppUser;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;
import java.util.UUID;

public interface AppUserRepository extends JpaRepository<AppUser, UUID> {
    Optional<AppUser> findByAuthUserId(String authUserId);

    Optional<AppUser> findByHandle(String handle);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<AppUser> findLockedById(UUID id);
}
