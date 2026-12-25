package com.bandup.modules.practice.listening.entity;

import java.time.Instant;
import java.util.UUID;

/** What the comparison with content needs of a clip. */
public record ClipState(UUID sourceId, Instant sourceVersion, boolean open) {}
