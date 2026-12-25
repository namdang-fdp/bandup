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
    public static final String DEFAULT_NAME = "Người học";

    // @RequiredArgsConstructor takes the @NonNull fields in this order.
    @NonNull
    @Column(updatable = false)
    private String authUserId;

    @NonNull @Setter private String displayName;
    @Setter private String avatarKey;
    @Setter private String coverKey;
    @Setter private String bio;

    /** The address of the public page, in small letters. Null until the learner picks one. */
    @Setter private String handle;

    /** Null until the first change after picking one. */
    @Setter private Instant handleChangedAt;

    /** The learner's own choice. Ask {@link #isPublic} before showing anything. */
    @Setter private boolean visible;

    @Enumerated(EnumType.STRING)
    private AccountStatus status = AccountStatus.ACTIVE;

    private Instant deletedAt;

    /** Whether other learners may see this one. */
    public boolean isPublic() {
        return visible && status == AccountStatus.ACTIVE;
    }

    /** Takes back everything others could see. The learner may start again. */
    public void clearPublicPage() {
        visible = false;
        displayName = DEFAULT_NAME;
        avatarKey = null;
        coverKey = null;
        bio = null;
        handle = null;
        handleChangedAt = null;
    }

    public void suspend() {
        if (status == AccountStatus.ACTIVE) status = AccountStatus.SUSPENDED;
    }

    public void reactivate() {
        if (status == AccountStatus.SUSPENDED) status = AccountStatus.ACTIVE;
    }
}
