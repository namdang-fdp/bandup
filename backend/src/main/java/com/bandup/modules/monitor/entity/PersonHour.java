package com.bandup.modules.monitor.entity;

import java.time.Instant;
import java.util.UUID;

public record PersonHour(Instant hour, UUID userId) {}
