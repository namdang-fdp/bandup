package com.bandup.modules.identity.repository;

import com.bandup.modules.identity.entity.AppUser;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface AppUserRepository extends JpaRepository<AppUser, UUID> {
    Optional<AppUser> findByAuthUserId(String authUserId);
}
