package com.bandup.modules.practice.speaking.service;

import com.bandup.modules.practice.speaking.dto.request.RoomAnswerRequest;
import com.bandup.modules.practice.speaking.dto.response.RoomPlanResponse;
import com.bandup.modules.practice.speaking.enumType.EndReason;

import java.time.Instant;
import java.util.UUID;

/** The speaking room as ai-service sees it. Every call may come twice. */
public interface SpeakingRoomService {
    /**
     * Works once for each ticket. TICKET_INVALID otherwise.
     *
     * @param at the side of the ai-service that asks. WRONG_SIDE changes nothing: the session goes
     *     on, and the next ticket leads to its room
     */
    RoomPlanResponse exchange(String ticket, String at);

    /** Whether the learner may stay. AUTH_UNAVAILABLE when nobody can tell. */
    boolean allowed(UUID sessionId);

    /** Where the recording of one answer goes. */
    String recordingUrl(UUID sessionId, int turn);

    void answer(UUID sessionId, RoomAnswerRequest request);

    /**
     * Settles the use and asks for the grading. Does nothing when the session is over. A room that
     * was BUSY puts the learner back into the queue instead.
     */
    void end(UUID sessionId, EndReason reason, Integer seconds);

    /** Gives free places to whoever waits, and ends the sessions that lost their turn. */
    void moveQueue(Instant now);

    /** Ends the session this person has open, if any. */
    void endOf(UUID userId);

    /** Ends sessions that nobody will end any more. */
    void endForgotten();
}
