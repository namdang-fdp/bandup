package com.bandup.modules.identity.dto.response;

import com.bandup.modules.identity.enumType.AccountStatus;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record UserResponse(
        UUID id, String displayName, AccountStatus status, List<String> roles, Instant createdAt) {}
