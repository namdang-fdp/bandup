package com.bandup.modules.identity.entity;

import com.bandup.infrastructure.persistence.BaseEntity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/** A token that sends content for its user. Only its SHA-256 is kept. */
@Entity
@Table(schema = "identity", name = "api_token")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class ApiToken extends BaseEntity {
    @Column(updatable = false)
    private UUID userId;

    private String name;
    private String tokenHash;

    /** Sends large amounts. Works only while its user is an administrator. */
    private boolean bulk;

    private Instant expiresAt;

    /** To the minute, so a busy script does not write on every call. */
    @Setter private Instant lastUsedAt;

    @Setter private Instant revokedAt;

    public ApiToken(UUID userId, String name, String tokenHash, boolean bulk, Instant expiresAt) {
        this(userId, name, tokenHash, bulk, expiresAt, null, null);
    }
}
