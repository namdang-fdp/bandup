package com.bandup.modules.room.service;

import com.bandup.modules.room.entity.Room;

import java.util.UUID;

/** The one place that decides whether somebody is in a room. Everything else asks here first. */
public interface RoomAccessService {
    /** An open room the learner is a member of, or 404. */
    Room joined(UUID actorId, UUID roomId);

    /** The same with the room locked until the transaction ends. */
    Room joinedLocked(UUID actorId, UUID roomId);

    /** Locked, and only for the host. */
    Room hosted(UUID actorId, UUID roomId);
}
