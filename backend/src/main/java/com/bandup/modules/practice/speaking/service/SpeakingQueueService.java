package com.bandup.modules.practice.speaking.service;

import com.bandup.modules.practice.api.dto.SpeakingTurn;
import com.bandup.modules.practice.speaking.dto.response.SpeakingQueueResponse;
import com.bandup.modules.practice.speaking.enumType.EndReason;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Who gets the next place in the speaking room. Everything that changes the queue runs in a
 * transaction that locks it first, before any session. Sessions are not ended here: advance says
 * which ones have to.
 */
public interface SpeakingQueueService {
    /** Nobody else changes the queue until the transaction ends. */
    void lock();

    /** Puts a session at the end. Does nothing when it is in the queue. */
    void join(UUID sessionId, UUID userId, Instant now);

    /** Takes a fast pass, unless there is one already or it would change nothing. */
    void usePass(UUID sessionId);

    /**
     * Gives places away and takes out who cannot stay.
     *
     * @return sessions that lost their turn. The caller ends them
     */
    List<UUID> advance(Instant now);

    /** Keeps the place until a ticket ends. NOT_YOUR_TURN unless the learner is called. */
    void keepPlace(UUID sessionId, Instant until);

    /** The session is LIVE. Its row stays until the room is known to work. */
    void enter(UUID sessionId, Instant now);

    /** The room works, so the fast pass is used up. */
    void confirm(UUID sessionId);

    /**
     * The room was busy after all: back to the head of the queue.
     *
     * @return false when that happened too often, or the session came from no queue
     */
    boolean putBack(UUID sessionId, Instant now);

    /** The session is over. Gives the fast pass back unless the learner was in the room. */
    void leave(UUID sessionId, EndReason reason);

    /** Null when the learner does not wait. */
    SpeakingQueueResponse mine(UUID userId);

    /**
     * What others may know about these learners: who waits, is called, or just came out. The places
     * are the ones they were told last.
     */
    Map<UUID, SpeakingTurn> turns(Collection<UUID> userIds);

    boolean isEmpty();

    /** Whether any page of the learner listens to the turn of this session. */
    void notePresence(UUID sessionId, UUID userId);

    /** After a restart: whoever does not come back is absent from now on. */
    void forgetPresence(Instant now);
}
