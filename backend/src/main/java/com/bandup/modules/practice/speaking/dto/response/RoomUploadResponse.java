package com.bandup.modules.practice.speaking.dto.response;

/** Where ai-service puts a recording. Signed for the internal host, never for a browser. */
public record RoomUploadResponse(String url) {}
