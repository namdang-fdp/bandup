package com.bandup.modules.identity.repository;

import com.bandup.modules.identity.entity.ApiToken;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ApiTokenRepository extends JpaRepository<ApiToken, UUID> {
    Optional<ApiToken> findByTokenHashAndRevokedAtIsNullAndExpiresAtAfter(String hash, Instant now);

    List<ApiToken> findByUserIdAndRevokedAtIsNullOrderByCreatedAtDesc(UUID userId);

    long countByUserIdAndRevokedAtIsNullAndExpiresAtAfter(UUID userId, Instant now);

    Optional<ApiToken> findByIdAndUserIdAndRevokedAtIsNull(UUID id, UUID userId);
}
