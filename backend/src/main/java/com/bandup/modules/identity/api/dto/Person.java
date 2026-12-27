package com.bandup.modules.identity.api.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * An account as administrators see it.
 *
 * @param email null when the auth service does not answer; never store or log it
 */
public record Person(
        UUID id, String name, String email, String status, List<String> roles, Instant createdAt) {}
