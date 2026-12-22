package com.bandup.modules.identity.entity;

import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(schema = "identity", name = "user_role")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserRole {
    @EmbeddedId private UserRoleId id;

    /** Null when the application granted it: provisioning, bootstrap or a migration. */
    private UUID grantedBy;

    private Instant grantedAt;

    public UserRole(UUID userId, UUID roleId, UUID grantedBy) {
        this.id = new UserRoleId(userId, roleId);
        this.grantedBy = grantedBy;
        this.grantedAt = Instant.now();
    }
}
