package com.bandup.modules.room.service;

import com.bandup.modules.room.entity.Room;

import java.util.UUID;

/** The one place that decides whether somebody is in a room. Everything else asks here first. */
public interface RoomAccessService {
    /** An open study room the learner is a member of, or 404. */
    Room joined(UUID actorId, UUID roomId);

    /** The same with the room locked until the transaction ends. */
    Room joinedLocked(UUID actorId, UUID roomId);

    /**
     * The same for a room of any kind, for what study rooms and alleys share: chat, voices and
     * reports.
     */
    Room inside(UUID actorId, UUID roomId);

    Room insideLocked(UUID actorId, UUID roomId);

    /** Locked, and only for the host. */
    Room hosted(UUID actorId, UUID roomId);

    /**
     * Locked, an open room the learner is in or could find without its code: an open door, a
     * friend's room or an invitation.
     */
    Room known(UUID actorId, UUID roomId);
}
