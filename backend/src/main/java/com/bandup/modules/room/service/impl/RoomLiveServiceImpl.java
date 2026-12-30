package com.bandup.modules.room.service.impl;

import com.bandup.infrastructure.realtime.RealtimeHub;
import com.bandup.modules.room.enumType.RoomActivity;
import com.bandup.modules.room.enumType.RoomPart;
import com.bandup.modules.room.service.RoomLiveService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Predicate;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomLiveServiceImpl implements RoomLiveService {
    static final String CHANNEL = "room";
    static final String ALLEYS = "alley";

    /**
     * Only one of the two ever has listeners for an id, and only the alley's own code asks which.
     */
    private static final List<String> CHANNELS = List.of(CHANNEL, ALLEYS);

    RealtimeHub hub;

    /** Only while they are connected; the page says it again after a restart. */
    Map<UUID, RoomActivity> activities = new ConcurrentHashMap<>();

    private static List<String> topics(UUID roomId) {
        return CHANNELS.stream().map(channel -> channel + ":" + roomId).toList();
    }

    @Override
    public void changed(UUID roomId, RoomPart part) {
        for (String topic : topics(roomId))
            hub.publish(topic, Map.of("type", "changed", "topic", topic, "part", part));
    }

    @Override
    public void publish(UUID roomId, String type, Object data, Predicate<UUID> to) {
        for (String topic : topics(roomId))
            hub.publish(topic, Map.of("type", type, "topic", topic, "data", data), to);
    }

    @Override
    public void tell(UUID userId, String type, Object data) {
        hub.tell(userId, Map.of("type", type, "data", data));
    }

    @Override
    public void remove(UUID roomId, UUID userId, String reason) {
        for (String topic : topics(roomId)) hub.remove(topic, userId, reason);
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
        return topics(roomId).stream()
                .map(hub::present)
                .flatMap(Set::stream)
                .collect(Collectors.toSet());
    }

    @Override
    public Map<UUID, Set<UUID>> present() {
        return hub.presentIn(CHANNEL);
    }

    @Override
    public Map<UUID, Set<UUID>> strolling() {
        return hub.presentIn(ALLEYS);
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
