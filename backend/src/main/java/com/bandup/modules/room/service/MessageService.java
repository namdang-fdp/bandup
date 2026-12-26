package com.bandup.modules.room.service;

import com.bandup.modules.room.dto.request.SendMessageRequest;
import com.bandup.modules.room.dto.response.MessageResponse;
import com.bandup.modules.room.entity.RoomMessage;
import com.bandup.modules.room.enumType.ReactionKind;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** The chat of a room. Learners with a block between them do not read each other. */
public interface MessageService {
    /** Up to 50, newest first, not older than the reader's first stay. */
    List<MessageResponse> page(UUID actorId, UUID roomId, UUID before);

    MessageResponse send(UUID actorId, UUID roomId, SendMessageRequest request);

    MessageResponse edit(UUID actorId, UUID roomId, UUID messageId, String content);

    /** By the author, or by the host in their own room. */
    void delete(UUID actorId, UUID roomId, UUID messageId);

    /** Null takes the reaction back. */
    MessageResponse react(UUID actorId, UUID roomId, UUID messageId, ReactionKind kind);

    void read(UUID actorId, UUID roomId, UUID messageId);

    /** Rooms without anything new are left out. */
    Map<UUID, Integer> unread(UUID actorId);

    void deleteOld(Instant now);

    /**
     * A message this learner may answer, react to or report: not deleted, not from somebody
     * blocked, not one they reported. Otherwise 404.
     */
    RoomMessage readable(UUID actorId, UUID roomId, UUID messageId);

    /** Deletes a message in the name of an administrator. One that is gone already is fine. */
    void moderate(UUID messageId);
}
