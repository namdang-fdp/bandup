package com.bandup.modules.identity.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.identity.enumType.ErasureStepState;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/** How far one part of an {@link AccountErasure} is. */
@Entity
@Table(schema = "identity", name = "account_erasure_step")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@RequiredArgsConstructor
public class AccountErasureStep extends BaseEntity {
    // @RequiredArgsConstructor takes the @NonNull fields in this order.
    @NonNull private UUID erasureId;
    @NonNull private String part;
    @NonNull private Integer position;

    @Enumerated(EnumType.STRING)
    private ErasureStepState state = ErasureStepState.WAITING;

    /** The type only: a message could quote what somebody wrote. */
    private String error;

    private Instant finishedAt;

    public void finish(Instant now) {
        state = ErasureStepState.DONE;
        error = null;
        finishedAt = now;
    }

    public void restart() {
        if (state != ErasureStepState.FAILED) return;
        state = ErasureStepState.WAITING;
        error = null;
    }

    public void fail(String type) {
        // Two runs at once: what is gone stays gone.
        if (state == ErasureStepState.DONE) return;
        state = ErasureStepState.FAILED;
        error = type;
    }
}
