package com.bandup.infrastructure.realtime;

import tools.jackson.databind.JsonNode;

import java.util.Set;
import java.util.UUID;

/**
 * One kind of topic, written "{name}:{id}". The module that owns the data implements this and
 * decides who may listen. Every caller here comes from a checked session, never from a frame.
 */
public interface RealtimeChannel {
    /** The part of the topic before the colon. */
    String name();

    /** Asked when somebody joins and again while they listen. */
    boolean mayJoin(UUID userId, UUID id);

    /** Somebody became present or, once their grace ran out, absent. */
    void present(UUID userId, UUID id, boolean present);

    /** A frame the hub does not know itself, from somebody who listens to this topic. */
    void received(UUID userId, UUID id, String type, JsonNode frame);

    /**
     * The client answered a beat.
     *
     * @param ids the topics of this channel that the socket listens to
     * @param active whether the person touched the page since the last beat
     */
    void alive(UUID userId, Set<UUID> ids, boolean active);
}
