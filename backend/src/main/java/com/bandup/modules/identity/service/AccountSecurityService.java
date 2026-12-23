package com.bandup.modules.identity.service;

import com.bandup.modules.identity.dto.request.SecurityActionRequest;
import com.bandup.modules.identity.dto.response.UserResponse;

import java.util.UUID;

public interface AccountSecurityService {
    /** Repeating an action is safe, and is how to recover from a half-finished one. */
    UserResponse apply(UUID actorId, UUID userId, SecurityActionRequest request);
}
