package com.bandup.modules.identity.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.identity.enumType.ErasureStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/** An order to delete one account with everything that belongs to it. Ids only. */
@Entity
@Table(schema = "identity", name = "account_erasure")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AccountErasure extends BaseEntity {
    private UUID userId;

    /** Null for an order made after a restore, and once that administrator is deleted too. */
    private UUID orderedBy;

    @Enumerated(EnumType.STRING)
    private ErasureStatus status = ErasureStatus.WAITING;

    /** Nothing is deleted before it, and nothing can be taken back after it. */
    private Instant startsAt;

    private Instant finishedAt;

    /** Somebody had locked the account before, so taking the order back leaves it locked. */
    private boolean wasLocked;

    /** Made again after the database came back from a backup. The person knows already. */
    private boolean restored;

    private int restarts;

    public static AccountErasure ordered(
            UUID userId, UUID orderedBy, Instant startsAt, boolean wasLocked) {
        var order = new AccountErasure();
        order.userId = userId;
        order.orderedBy = orderedBy;
        order.startsAt = startsAt;
        order.wasLocked = wasLocked;
        return order;
    }

    public static AccountErasure repeated(UUID userId, Instant now) {
        var order = ordered(userId, null, now, true);
        order.restored = true;
        return order;
    }

    public boolean cancellable(Instant now) {
        return status == ErasureStatus.WAITING && now.isBefore(startsAt);
    }

    public void cancel(Instant now) {
        status = ErasureStatus.CANCELLED;
        finishedAt = now;
    }

    /** False when there is nothing to do: too early, taken back or done. */
    public boolean begin(Instant now) {
        if (!ErasureStatus.OPEN.contains(status) || now.isBefore(startsAt)) return false;
        status = ErasureStatus.RUNNING;
        return true;
    }

    public void fail() {
        if (status == ErasureStatus.RUNNING) status = ErasureStatus.FAILED;
    }

    public void restart() {
        status = ErasureStatus.RUNNING;
        restarts++;
    }

    public void finish(Instant now) {
        status = ErasureStatus.DONE;
        finishedAt = now;
    }
}
