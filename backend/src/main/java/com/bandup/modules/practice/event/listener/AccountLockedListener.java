package com.bandup.modules.practice.event.listener;

import com.bandup.modules.identity.event.AccountLockedEvent;
import com.bandup.modules.practice.speaking.service.SpeakingRoomService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Closes the speaking room of somebody who was locked, so that it is settled and not left open. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
class AccountLockedListener {
    SpeakingRoomService rooms;

    @ApplicationModuleListener
    void on(AccountLockedEvent event) {
        rooms.endOf(event.userId());
    }
}
