package com.bandup.modules.room.service.impl;

import com.bandup.modules.practice.api.PracticeApi;
import com.bandup.modules.practice.api.dto.SpeakingTurn;
import com.bandup.modules.room.enumType.RoomPart;
import com.bandup.modules.room.service.AlleyTurnService;
import com.bandup.modules.room.service.RoomLiveService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/** Asks practice instead of being told: the queue knows nothing about alleys. */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AlleyTurnServiceImpl implements AlleyTurnService {
    PracticeApi practice;
    RoomLiveService live;

    /** By alley, what its pages know. Empty ones are left out. */
    Map<UUID, Map<UUID, SpeakingTurn>> known = new ConcurrentHashMap<>();

    @Override
    public void tick() {
        var alleys = live.strolling();
        known.keySet().retainAll(alleys.keySet());
        if (alleys.isEmpty()) return;
        var turns =
                practice.speakingTurns(
                        alleys.values().stream().flatMap(Set::stream).collect(Collectors.toSet()));
        alleys.forEach((id, people) -> {
            var now = new HashMap<>(turns);
            now.keySet().retainAll(people);
            var before = now.isEmpty() ? known.remove(id) : known.put(id, now);
            if (!now.equals(before == null ? Map.of() : before)) live.changed(id, RoomPart.PEOPLE);
        });
    }
}
