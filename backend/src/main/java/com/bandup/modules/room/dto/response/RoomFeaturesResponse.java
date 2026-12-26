package com.bandup.modules.room.dto.response;

/** Whether the web shows rooms and the call button at all. */
public record RoomFeaturesResponse(boolean rooms, boolean calls) {}
