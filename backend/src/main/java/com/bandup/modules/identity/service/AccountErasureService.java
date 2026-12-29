package com.bandup.modules.identity.service;

import com.bandup.modules.identity.dto.request.EraseAccountRequest;
import com.bandup.modules.identity.dto.response.ErasurePreviewResponse;
import com.bandup.modules.identity.dto.response.ErasureResponse;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Orders to delete an account. The work itself is in ErasureJob. */
public interface AccountErasureService {
    /** An order that should be worked on now. */
    record Due(UUID id, UUID jobId) {}

    /** What is left to do of one order. */
    record Work(UUID userId, List<String> parts) {}

    ErasurePreviewResponse preview(UUID actorId, UUID userId);

    /** The latest order, also when the account is gone. Null when there is none. */
    ErasureResponse get(UUID userId);

    /** Locks the account at once. The deletion starts a day later. */
    ErasureResponse order(UUID actorId, UUID userId, EraseAccountRequest request);

    /** Only before it starts. The account is as open as it was. */
    ErasureResponse cancel(UUID actorId, UUID userId, String code);

    /** Goes on with an order that stopped, at the part that went wrong. */
    ErasureResponse retry(UUID actorId, UUID userId);

    /** Whether this account is about to go. */
    boolean pending(UUID userId);

    List<Due> due(Instant now);

    /** Null when there is nothing to do. */
    Work begin(UUID erasureId);

    void finishPart(UUID erasureId, String part);

    void failPart(UUID erasureId, String part, String error);

    /** Forgets orders that ended 100 days ago. */
    void clear(Instant now);

    /**
     * For right after the database came back from a backup. Orders again whoever was deleted since,
     * and takes back what was waiting then: nobody knows whether it was cancelled later.
     */
    Restored afterRestore();

    record Restored(int again, List<UUID> takenBack) {}
}
