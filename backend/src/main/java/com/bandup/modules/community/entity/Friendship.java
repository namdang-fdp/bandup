package com.bandup.modules.community.entity;

import com.bandup.modules.community.enumType.FriendRelation;
import com.bandup.modules.community.enumType.FriendshipStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import org.hibernate.annotations.UuidGenerator;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/** Two learners, in one row whoever asked first. Lock it before changing anything between them. */
@Entity
@Table(schema = "community", name = "friendship")
@Getter
public class Friendship {
    private static final Duration QUIET = Duration.ofDays(30);

    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID requesterId;
    private UUID addresseeId;

    @Enumerated(EnumType.STRING)
    private FriendshipStatus status;

    private Instant requestedAt;
    private Instant respondedAt;

    /** Until then nothing the requester sends arrives, and nobody tells them. */
    private Instant quietUntil;

    /** Counts what was published about this pair. */
    private int revision;

    public UUID other(UUID userId) {
        return requesterId.equals(userId) ? addresseeId : requesterId;
    }

    public FriendRelation relationOf(UUID userId) {
        boolean asked = requesterId.equals(userId);
        return switch (status) {
            case ACCEPTED -> FriendRelation.FRIENDS;
            case PENDING -> asked ? FriendRelation.SENT : FriendRelation.RECEIVED;
            case DECLINED -> asked ? FriendRelation.SENT : FriendRelation.NONE;
            case ENDED -> FriendRelation.NONE;
        };
    }

    public void ask(UUID userId, Instant now) {
        boolean quiet =
                requesterId.equals(userId) && quietUntil != null && now.isBefore(quietUntil);
        status = quiet ? FriendshipStatus.DECLINED : FriendshipStatus.PENDING;
        if (!quiet) quietUntil = null;
        addresseeId = other(userId);
        requesterId = userId;
        requestedAt = now;
        respondedAt = null;
    }

    public void accept(Instant now) {
        status = FriendshipStatus.ACCEPTED;
        respondedAt = now;
        quietUntil = null;
    }

    public void decline(Instant now) {
        status = FriendshipStatus.DECLINED;
        respondedAt = now;
        quietUntil = now.plus(QUIET);
    }

    /** Keeps quietUntil, or taking a request back would get around it. */
    public void end() {
        status = FriendshipStatus.ENDED;
    }

    public int nextRevision() {
        return ++revision;
    }
}
