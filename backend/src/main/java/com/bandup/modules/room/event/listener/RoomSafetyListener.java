package com.bandup.modules.room.event.listener;

import com.bandup.modules.community.event.FriendshipChangedEvent;
import com.bandup.modules.identity.event.AccountLockedEvent;
import com.bandup.modules.room.enumType.CallEnd;
import com.bandup.modules.room.service.AlleyWalkService;
import com.bandup.modules.room.service.CallExitService;
import com.bandup.modules.room.service.RoomLiveService;
import com.bandup.modules.room.service.RoomService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Both may arrive twice; the second time there is nothing left to do. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomSafetyListener {
    RoomService rooms;
    RoomLiveService live;
    CallExitService calls;
    AlleyWalkService walks;

    /** An old event could name a block that is gone. They can simply enter again then. */
    @ApplicationModuleListener
    void on(FriendshipChangedEvent event) {
        if (!event.blocked()) return;
        walks.separate(event.userId(), event.otherId());
        rooms.separate(event.userId(), event.otherId());
        // Both may still sit in the room of a third person.
        calls.separate(event.userId(), event.otherId());
    }

    @ApplicationModuleListener
    void on(AccountLockedEvent event) {
        calls.leave(event.userId(), CallEnd.LOCKED);
        live.disconnect(event.userId());
    }
}
