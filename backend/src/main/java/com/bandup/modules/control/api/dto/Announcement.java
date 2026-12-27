package com.bandup.modules.control.api.dto;

import java.time.Instant;
import java.util.UUID;

/** Both can be null: no English text, no end. */
public record Announcement(UUID id, String text, String textEn, Instant endsAt) {}
