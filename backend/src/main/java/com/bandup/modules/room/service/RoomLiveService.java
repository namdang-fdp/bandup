package com.bandup.modules.room.service;

import com.bandup.modules.room.enumType.RoomActivity;
import com.bandup.modules.room.enumType.RoomPart;

import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** What goes out to the open pages. Everything here leaves after the transaction commits. */
public interface RoomLiveService {
    /**
     * Everybody in the room loads this part again, so what each may see is decided in one place.
     */
    void changed(UUID roomId, RoomPart part);

    /** To everybody in the room but those. */
    void publish(UUID roomId, String type, Object data, Set<UUID> except);

    /** To every page of one learner, in the room or not. */
    void tell(UUID userId, String type, Object data);

    /** Cuts one person off at once. */
    void remove(UUID roomId, UUID userId, String reason);

    /** Closes every socket of this learner. */
    void disconnect(UUID userId);

    /** Closes the sockets of one session. */
    void signOut(UUID userId, String cookie);

    Set<UUID> present(UUID roomId);

    Map<UUID, Set<UUID>> present();

    /** Null when unknown or hidden. */
    RoomActivity activity(UUID userId);

    /** Null hides it. */
    void setActivity(UUID userId, RoomActivity activity);
}
