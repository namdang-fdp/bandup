package com.bandup.modules.room.service.impl;

import com.bandup.infrastructure.realtime.RealtimeChannel;
import com.bandup.modules.room.enumType.RoomKind;
import com.bandup.modules.room.policy.RoomSwitchPolicy;
import com.bandup.modules.room.repository.RoomMemberRepository;
import com.bandup.modules.room.service.AlleyService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import tools.jackson.databind.JsonNode;

import java.util.Set;
import java.util.UUID;

/** What comes in from the pages that show an alley. */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AlleyChannelServiceImpl implements RealtimeChannel {
    RoomSwitchPolicy switches;
    RoomMemberRepository members;
    AlleyService alleys;

    @Override
    public String name() {
        return RoomLiveServiceImpl.ALLEYS;
    }

    @Override
    public boolean mayJoin(UUID userId, UUID id) {
        return switches.alley(userId) && members.isActive(id, userId, RoomKind.ALLEY);
    }

    @Override
    public void present(UUID userId, UUID id, boolean present) {
        if (!present) alleys.lost(userId, id);
    }

    @Override
    public void received(UUID userId, UUID id, String type, JsonNode frame) {}

    @Override
    public void alive(UUID userId, Set<UUID> ids, boolean active) {}
}
