package com.bandup.modules.room.service.impl;

import com.bandup.infrastructure.realtime.RealtimeHub;
import com.bandup.modules.room.enumType.RoomActivity;
import com.bandup.modules.room.enumType.RoomPart;
import com.bandup.modules.room.service.RoomLiveService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Predicate;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomLiveServiceImpl implements RoomLiveService {
    static final String CHANNEL = "room";

    RealtimeHub hub;

    /** Only while they are connected; the page says it again after a restart. */
    Map<UUID, RoomActivity> activities = new ConcurrentHashMap<>();

    private static String topic(UUID roomId) {
        return CHANNEL + ":" + roomId;
    }

    @Override
    public void changed(UUID roomId, RoomPart part) {
        hub.publish(topic(roomId), Map.of("type", "changed", "topic", topic(roomId), "part", part));
    }

    @Override
    public void publish(UUID roomId, String type, Object data, Predicate<UUID> to) {
        hub.publish(topic(roomId), Map.of("type", type, "topic", topic(roomId), "data", data), to);
    }

    @Override
    public void tell(UUID userId, String type, Object data) {
        hub.tell(userId, Map.of("type", type, "data", data));
    }

    @Override
    public void remove(UUID roomId, UUID userId, String reason) {
        hub.remove(topic(roomId), userId, reason);
    }

    @Override
    public void disconnect(UUID userId) {
        hub.disconnect(userId);
        activities.remove(userId);
    }

    @Override
    public void signOut(UUID userId, String cookie) {
        hub.disconnect(userId, cookie);
    }

    @Override
    public Set<UUID> present(UUID roomId) {
        return hub.present(topic(roomId));
    }

    @Override
    public Map<UUID, Set<UUID>> present() {
        return hub.presentIn(CHANNEL);
    }

    @Override
    public RoomActivity activity(UUID userId) {
        return activities.get(userId);
    }

    @Override
    public void setActivity(UUID userId, RoomActivity activity) {
        if (activity == null) activities.remove(userId);
        else activities.put(userId, activity);
    }
}
