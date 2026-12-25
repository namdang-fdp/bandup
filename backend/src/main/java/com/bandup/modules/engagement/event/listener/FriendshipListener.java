package com.bandup.modules.engagement.event.listener;

import com.bandup.modules.community.event.FriendshipChangedEvent;
import com.bandup.modules.engagement.service.LeagueService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Keeps a copy of who is whose friend, as community may not be called from here. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class FriendshipListener {
    LeagueService league;

    @ApplicationModuleListener
    void on(FriendshipChangedEvent event) {
        league.changeFriendship(
                event.userId(),
                event.otherId(),
                event.friends(),
                event.blocked(),
                event.revision());
    }
}
