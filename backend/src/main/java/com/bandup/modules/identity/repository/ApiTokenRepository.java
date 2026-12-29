package com.bandup.modules.identity.repository;

import com.bandup.modules.identity.entity.ApiToken;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ApiTokenRepository extends JpaRepository<ApiToken, UUID> {
    Optional<ApiToken> findByTokenHashAndRevokedAtIsNullAndExpiresAtAfter(String hash, Instant now);

    List<ApiToken> findByUserIdAndRevokedAtIsNullOrderByCreatedAtDesc(UUID userId);

    long countByUserIdAndRevokedAtIsNullAndExpiresAtAfter(UUID userId, Instant now);

    /** Only this column: saving the entity would undo a revoke that came in between. */
    @Modifying
    @Query("UPDATE ApiToken t SET t.lastUsedAt = :now WHERE t.id = :id")
    void used(UUID id, Instant now);

    @Modifying
    @Query("DELETE FROM ApiToken t WHERE t.userId = :userId")
    void deleteByUserId(UUID userId);

    Optional<ApiToken> findByIdAndUserIdAndRevokedAtIsNull(UUID id, UUID userId);
}
