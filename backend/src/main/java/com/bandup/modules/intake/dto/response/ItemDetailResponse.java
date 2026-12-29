package com.bandup.modules.intake.dto.response;

import tools.jackson.databind.JsonNode;

import java.util.List;
import java.util.UUID;

/**
 * @param state PENDING, REJECTED or DELETED, or else what the content is now: DRAFT, IN_REVIEW,
 *     PUBLISHED or ARCHIVED
 * @param newVersion DRAFT or IN_REVIEW when the sender has a new version of what is published. Then
 *     data and version are those of the new one. Null when there is none
 * @param version what an update has to name; null when the item cannot be changed at the gate
 * @param current false when data is what was sent, because this type cannot be read back or there
 *     is no content
 * @param data null when what was sent is forgotten
 */
public record ItemDetailResponse(
        UUID id,
        UUID packageId,
        String type,
        String ref,
        String state,
        String newVersion,
        String version,
        boolean current,
        JsonNode data,
        List<FindingResponse> findings) {}
