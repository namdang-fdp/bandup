package com.bandup.modules.practice.speaking.service;

import com.bandup.modules.practice.speaking.dto.request.ListSpeakingRequest;
import com.bandup.modules.practice.speaking.dto.request.StartSpeakingRequest;
import com.bandup.modules.practice.speaking.dto.response.RoomTicketResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingQueueResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingSessionResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingSummaryResponse;
import com.bandup.modules.practice.speaking.entity.SpeakingOrder;

import org.springframework.data.domain.Page;

import java.util.UUID;

/** Speaking sessions as learners see them. Those of others do not exist: NOT_FOUND. */
public interface SpeakingService {
    /** Opens a session of its own, which takes one use of the learner's plan. */
    SpeakingSessionResponse start(UUID actorId, StartSpeakingRequest request);

    /**
     * Opens a session for a part of an attempt. No use is taken: the caller settles that. An unused
     * session of the learner is closed, a running one is refused.
     *
     * @param order with an attemptSectionId that the caller has checked
     */
    SpeakingSessionResponse open(SpeakingOrder order);

    /**
     * Asks for a place in the room. Again changes nothing but the pass.
     *
     * @param usePass takes a fast pass if the learner has to wait
     */
    SpeakingQueueResponse queue(UUID actorId, UUID sessionId, boolean usePass);

    /**
     * Lets the learner into the room, once and soon, after the queue called them. A new ticket ends
     * the last one.
     *
     * @param login the learner's session cookie
     */
    RoomTicketResponse ticket(UUID actorId, UUID sessionId, String login);

    /** Closes a session that was never entered and gives the use back. */
    void cancel(UUID actorId, UUID sessionId);

    SpeakingSessionResponse get(UUID actorId, UUID sessionId);

    /** Newest first, without those of attempts. */
    Page<SpeakingSummaryResponse> list(UUID actorId, ListSpeakingRequest request);

    /** Asks again for a grading that failed, or for feedback on answers that is missing. Free. */
    SpeakingSessionResponse grade(UUID actorId, UUID sessionId);

    /** The words and scores stay. */
    void deleteRecordings(UUID actorId, UUID sessionId);
}
