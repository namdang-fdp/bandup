package com.bandup.modules.practice.speaking.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/** Somebody waiting for a place in the speaking room. */
@Entity
@Table(schema = "practice", name = "speaking_queue")
@Getter
@Setter
public class SpeakingQueueEntry {
    @Id private UUID sessionId;
    private UUID userId;
    private Instant joinedAt;

    /** The smallest goes first. */
    private Instant rankAt;

    private int headStartSeconds;

    /** Nobody goes past any more. */
    private boolean locked;

    /** Set while a place is kept. */
    private Instant calledUntil;

    /** Not called again before. */
    private Instant restsUntil;

    /** Set once the session is LIVE, until ai-service shows that the room works. */
    private Instant enteredAt;

    private int missed;
    private int busy;
    private Instant absentSince;
    private UUID passId;

    /** Moves ahead by what the head start has grown. It never shrinks. */
    public void startAhead(int seconds) {
        if (seconds <= headStartSeconds) return;
        rankAt = rankAt.minusSeconds(seconds - headStartSeconds);
        headStartSeconds = seconds;
    }

    public void call(Instant until) {
        calledUntil = until;
        restsUntil = null;
        locked = true;
    }

    /** The place goes to the next one, and this learner comes right behind them. */
    public void miss(Instant rank) {
        missed++;
        calledUntil = null;
        locked = false;
        rankAt = rank;
    }

    public void enter(Instant now) {
        calledUntil = null;
        enteredAt = now;
    }

    /** Back to the head of the queue. */
    public void putBack(Instant rank, Instant rests) {
        busy++;
        enteredAt = null;
        locked = true;
        rankAt = rank;
        restsUntil = rests;
    }
}
