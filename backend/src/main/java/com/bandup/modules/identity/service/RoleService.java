package com.bandup.modules.identity.service;

import com.bandup.modules.identity.dto.response.UserResponse;

import org.springframework.data.domain.Page;

import java.util.Set;
import java.util.UUID;

public interface RoleService {
    /**
     * Grants ADMIN to the first administrator. Does nothing once that happened, even if revoked.
     */
    void bootstrapAdmin(UUID userId);

    /** Newest accounts first. Without ids it is everybody. */
    Page<UserResponse> list(Set<UUID> ids, int page, int size);

    /** One user with current roles. */
    UserResponse get(UUID userId);

    UserResponse grant(UUID actorId, UUID userId, String role);

    UserResponse revoke(UUID actorId, UUID userId, String role);
}
