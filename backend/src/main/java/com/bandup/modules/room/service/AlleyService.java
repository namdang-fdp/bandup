package com.bandup.modules.room.service;

import com.bandup.modules.room.dto.response.AlleyPersonResponse;
import com.bandup.modules.room.dto.response.AlleyVisitResponse;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Who is in which alley. Being in one lasts as long as the page, and nobody is in two. */
public interface AlleyService {
    /**
     * Finds a place: with friends, else where most people are, else in a new alley. Whoever is in
     * one already stays there, and the newest page has the learner.
     */
    AlleyVisitResponse enter(UUID actorId);

    /** By the page that has the learner. Fine to repeat, and nothing for an older page. */
    void leave(UUID actorId, UUID roomId, UUID visitId);

    /** Everybody in the alley the reader is in, but for those a block keeps from them. */
    List<AlleyPersonResponse> people(UUID actorId, UUID roomId);

    /** Whether the others see more than the name. Kept for the next time. */
    void choose(UUID actorId, boolean nameOnly);

    /** Whether this page has the learner. After a restart the first one that asks does. */
    boolean holds(UUID userId, UUID visitId);

    /** The last connection has been gone for the grace of the hub. */
    void lost(UUID userId, UUID roomId);

    /** By an administrator. This alley stays closed to them; another one does not. */
    void showOut(UUID userId, UUID roomId);

    /** When the account is deleted. */
    void leaveForGood(UUID userId);

    /** Ends stays without a connection and closes alleys nobody came to. */
    void sweep(Instant now);

    void keep(Instant now);
}
