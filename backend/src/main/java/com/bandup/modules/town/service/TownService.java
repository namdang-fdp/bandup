package com.bandup.modules.town.service;

import com.bandup.modules.town.dto.request.TomTurnRequest;
import com.bandup.modules.town.dto.response.TomTurnResponse;
import com.bandup.modules.town.dto.response.TomVisitResponse;

import java.util.UUID;

/** The café in the alley, where Tom talks. */
public interface TownService {
    TomVisitResponse visit(UUID actorId);

    TomTurnResponse turn(UUID actorId, TomTurnRequest request);
}
