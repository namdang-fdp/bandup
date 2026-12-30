package com.bandup.modules.room.service.impl;

import com.bandup.infrastructure.realtime.RealtimeChannel;
import com.bandup.modules.room.dto.request.WalkRequest;
import com.bandup.modules.room.enumType.AlleyGesture;
import com.bandup.modules.room.enumType.RoomKind;
import com.bandup.modules.room.policy.RoomSwitchPolicy;
import com.bandup.modules.room.repository.RoomMemberRepository;
import com.bandup.modules.room.service.AlleyService;
import com.bandup.modules.room.service.AlleyWalkService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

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
    AlleyWalkService walks;
    ObjectMapper mapper;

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
    public void received(UUID userId, UUID id, String type, JsonNode frame) {
        switch (type) {
            case "look" -> walks.look(userId, id);
            case "move" -> {
                if (!alleys.holds(userId, visit(frame))) return;
                var to = walk(frame);
                if (to != null) walks.move(userId, id, to);
            }
            case "bench" -> {
                if (alleys.holds(userId, visit(frame))) walks.sit(userId, id);
            }
            case "gesture" -> {
                var gesture = gesture(frame);
                if (gesture != null && alleys.holds(userId, visit(frame)))
                    walks.gesture(userId, id, gesture);
            }
            default -> {}
        }
    }

    private static UUID visit(JsonNode frame) {
        try {
            return UUID.fromString(frame.path("visitId").asString(""));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static AlleyGesture gesture(JsonNode frame) {
        try {
            return AlleyGesture.valueOf(frame.path("gesture").asString(""));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private WalkRequest walk(JsonNode frame) {
        try {
            return mapper.treeToValue(frame, WalkRequest.class);
        } catch (JacksonException e) {
            return null;
        }
    }

    @Override
    public void alive(UUID userId, Set<UUID> ids, boolean active) {}
}
