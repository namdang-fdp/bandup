package com.bandup.modules.room.service.impl;

import com.bandup.infrastructure.realtime.RealtimeChannel;
import com.bandup.modules.community.api.CommunityApi;
import com.bandup.modules.room.enumType.RoomActivity;
import com.bandup.modules.room.enumType.RoomKind;
import com.bandup.modules.room.enumType.RoomPart;
import com.bandup.modules.room.policy.RoomSwitchPolicy;
import com.bandup.modules.room.repository.RoomMemberRepository;
import com.bandup.modules.room.repository.RoomRepository;
import com.bandup.modules.room.service.FocusService;
import com.bandup.modules.room.service.RoomLiveService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import tools.jackson.databind.JsonNode;

import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** What comes in from the open pages. Nothing here is stored; that only happens over HTTP. */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomChannelServiceImpl implements RealtimeChannel {
    RoomSwitchPolicy switches;
    RoomRepository rooms;
    RoomMemberRepository members;
    RoomLiveService live;
    CommunityApi community;
    FocusService focus;
    TransactionTemplate transaction;

    @Override
    public String name() {
        return RoomLiveServiceImpl.CHANNEL;
    }

    @Override
    public boolean mayJoin(UUID userId, UUID id) {
        return switches.open(userId) && members.isActive(id, userId, RoomKind.STUDY);
    }

    @Override
    public void present(UUID userId, UUID id, boolean present) {
        var now = Instant.now();
        transaction.executeWithoutResult(status -> {
            members.touch(id, List.of(userId), now);
            rooms.touch(List.of(id), now);
            live.changed(id, RoomPart.PEOPLE);
        });
        if (present) focus.arrive(userId, id, now);
        else if (live.present().values().stream().noneMatch(ids -> ids.contains(userId)))
            live.setActivity(userId, null);
    }

    @Override
    public void received(UUID userId, UUID id, String type, JsonNode frame) {
        switch (type) {
            case "typing" -> {
                var except = new HashSet<>(community.blocked(userId));
                except.add(userId);
                live.publish(
                        id, "typing", Map.of("userId", userId), reader -> !except.contains(reader));
            }
            case "activity" -> {
                var activity = activity(frame.path("activity").asString(""));
                if (activity == live.activity(userId)) return;
                live.setActivity(userId, activity);
                live.changed(id, RoomPart.PEOPLE);
            }
            default -> {}
        }
    }

    @Override
    public void alive(UUID userId, Set<UUID> ids, boolean active) {
        focus.seen(userId, ids, active, Instant.now());
    }

    private static RoomActivity activity(String name) {
        for (var activity : RoomActivity.values())
            if (activity.name().equals(name)) return activity;
        return null;
    }
}
