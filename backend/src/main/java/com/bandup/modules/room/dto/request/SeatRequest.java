package com.bandup.modules.room.dto.request;

import java.util.UUID;

/** A seat as the page that took it proves it: with its session, not with the id alone. */
public record SeatRequest(UUID roomId, UUID seatId, UUID userId, String cookie) {}
