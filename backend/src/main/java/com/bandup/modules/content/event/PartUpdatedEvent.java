package com.bandup.modules.content.event;

import java.util.UUID;

/** The title or the topic of a part of a published test changed. */
public record PartUpdatedEvent(UUID testId) {}
