package com.bandup.modules.content.api.dto;

import java.time.Instant;
import java.util.UUID;

/** A test or a lesson with something to listen to. A new version means: read its clips again. */
public record ListeningSource(UUID id, Instant version) {}
