package com.bandup.infrastructure.ratelimit;

/** How often one user may call one group of APIs. Each module declares its own. */
public record RateLimit(String name, int perMinute, int perDay) {}
