package com.bandup.modules.monitor.entity;

import java.time.Instant;
import java.util.UUID;

public record LastSeen(UUID userId, Instant seenAt, long seconds) {}
