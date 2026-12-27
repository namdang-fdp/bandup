package com.bandup.modules.monitor.dto.response;

/** What became of the people who joined in this window, up to now. */
public record FunnelResponse(int joined, int learned, int paid) {}
