package com.bandup.modules.practice.event;

import java.util.UUID;

/** Test fixture: a module asked for background work on one task. */
public record FixtureTaskRequestedEvent(UUID taskId) {}
