package com.bandup.modules.billing.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

/** Stays when the Google account is unlinked, so it cannot serve a second user. */
@Entity
@Table(schema = "billing", name = "free_ai_claim")
@Getter
public class FreeAiClaim {
    @Id private UUID userId;
    private String googleHash;
    private Instant createdAt;
}
