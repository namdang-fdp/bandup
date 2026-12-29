package com.bandup.modules.room.service;

import com.bandup.modules.room.dto.request.ListRoomsRequest;
import com.bandup.modules.room.dto.request.SaveRoomRequest;
import com.bandup.modules.room.dto.response.RoomCardResponse;
import com.bandup.modules.room.dto.response.RoomFeaturesResponse;
import com.bandup.modules.room.dto.response.RoomGuestResponse;
import com.bandup.modules.room.dto.response.RoomPersonResponse;
import com.bandup.modules.room.dto.response.RoomResponse;

import org.springframework.data.domain.Page;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Rooms and who is in them. Somebody else's room answers 404, like one that never existed. */
public interface RoomService {
    RoomFeaturesResponse features(UUID actorId);

    Page<RoomCardResponse> list(UUID actorId, ListRoomsRequest request);

    RoomResponse create(UUID actorId, SaveRoomRequest request);

    RoomResponse get(UUID actorId, UUID roomId);

    RoomResponse update(UUID actorId, UUID roomId, SaveRoomRequest request);

    void close(UUID actorId, UUID roomId);

    /** What the page shows before somebody walks in with a code. */
    RoomCardResponse preview(UUID actorId, String code);

    RoomResponse join(UUID actorId, UUID roomId, String code);

    /** The old code stops working at once. */
    RoomResponse changeCode(UUID actorId, UUID roomId);

    RoomResponse transfer(UUID actorId, UUID roomId, UUID userId);

    List<RoomPersonResponse> people(UUID actorId, UUID roomId);

    /** Leaves when it is the own id, otherwise shows somebody the door. */
    void remove(UUID actorId, UUID roomId, UUID userId, boolean ban);

    List<RoomGuestResponse> bans(UUID actorId, UUID roomId);

    void liftBan(UUID actorId, UUID roomId, UUID userId);

    List<RoomGuestResponse> invited(UUID actorId, UUID roomId);

    void invite(UUID actorId, UUID roomId, UUID userId);

    /** The invited learner declines, or the host takes the invitation back. */
    void withdrawInvite(UUID actorId, UUID roomId, UUID userId);

    /** Closes the sockets this very session opened, on all its tabs. */
    void signOut(UUID actorId, String cookie);

    /** Open rooms this person runs or sits in. */
    List<UUID> openOf(UUID userId);

    /**
     * Somebody whose account is being deleted leaves a room. If they ran it, the next one does, or
     * it closes when nobody is left.
     */
    void leaveForGood(UUID userId, UUID roomId);

    /** Two learners no longer want to meet: whoever runs the room keeps it. */
    void separate(UUID a, UUID b);

    /** Writes down who is here, for the time after a restart. */
    void notePresence(Instant now);

    /** Closes rooms nobody has come to for long. */
    void keep(Instant now);

    /** Closes a room in the name of an administrator. */
    void moderate(UUID roomId);
}
