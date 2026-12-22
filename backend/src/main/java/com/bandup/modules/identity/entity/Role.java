package com.bandup.modules.identity.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;

/** Roles and their permissions are reference data owned by migrations. */
@Entity
@Table(schema = "identity", name = "role")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Role {
    public static final String ADMIN = "ADMIN";

    /** The learner role every account starts with. */
    public static final String USER = "USER";

    @Id private UUID id;
    private String code;

    /** On ADMIN only: when INITIAL_ADMIN_EMAIL received it. Never cleared. */
    @Setter private Instant bootstrappedAt;

    @ManyToMany
    @JoinTable(
            schema = "identity",
            name = "role_permission",
            joinColumns = @JoinColumn(name = "role_id"),
            inverseJoinColumns = @JoinColumn(name = "permission_id"))
    private Set<Permission> permissions;
}
