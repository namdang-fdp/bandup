package com.bandup.modules.content.api.dto;

import java.util.List;
import java.util.UUID;

/** Which parts and questions a test has. Only an {@code open} test takes new attempts. */
public record TestOutline(
        UUID id, String examCode, String kind, boolean open, List<Section> sections) {
    public record Section(UUID id, String skill, String partCode, List<UUID> questionIds) {}
}
