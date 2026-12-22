package com.bandup.modules.identity.entity;

import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(schema = "identity", name = "user_role")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@RequiredArgsConstructor
public class UserRole {
    @NonNull @EmbeddedId private UserRoleId id;

    /** Null when the application granted it: provisioning, bootstrap or a migration. */
    @Setter private UUID grantedBy;

    private Instant grantedAt = Instant.now();
}
