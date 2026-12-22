package com.bandup.modules.identity.service;

import java.util.UUID;

public interface RoleService {
    /**
     * Grants ADMIN to the first administrator. Does nothing once that happened, even if revoked.
     */
    void bootstrapAdmin(UUID userId);
}
