package com.bandup.modules.room.service;

import com.bandup.modules.room.dto.response.RoomRankResponse;
import com.bandup.modules.room.dto.response.StudyStatsResponse;

import java.util.List;
import java.util.UUID;

/** What the stretches of focus add up to. */
public interface StatsService {
    StudyStatsResponse of(UUID userId);

    /** Members only, most focus in this room this week first. Who has none is left out. */
    List<RoomRankResponse> ranking(UUID actorId, UUID roomId);
}
