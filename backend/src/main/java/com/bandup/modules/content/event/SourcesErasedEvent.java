package com.bandup.modules.content.event;

import java.util.List;
import java.util.UUID;

/**
 * These tests and lessons no longer exist, because the account of whoever made them was deleted.
 * Whoever keeps a copy of something in them drops it.
 */
public record SourcesErasedEvent(UUID id, List<UUID> sourceIds) {}
