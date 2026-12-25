package com.bandup.modules.identity.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.identity.enumType.AccountStatus;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/** The application's user; authUserId links it to the Better Auth account. */
@Entity
@Table(schema = "identity", name = "app_user")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@RequiredArgsConstructor
public class AppUser extends BaseEntity {
    // @RequiredArgsConstructor takes the @NonNull fields in this order.
    @NonNull
    @Column(updatable = false)
    private String authUserId;

    @NonNull @Setter private String displayName;
    @Setter private String avatarKey;

    @Enumerated(EnumType.STRING)
    private AccountStatus status = AccountStatus.ACTIVE;

    private Instant deletedAt;

    public void suspend() {
        if (status == AccountStatus.ACTIVE) status = AccountStatus.SUSPENDED;
    }

    public void reactivate() {
        if (status == AccountStatus.SUSPENDED) status = AccountStatus.ACTIVE;
    }
}
