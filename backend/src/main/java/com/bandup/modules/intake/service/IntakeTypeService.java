package com.bandup.modules.intake.service;

import com.bandup.modules.intake.api.IntakeHandler;
import com.bandup.modules.intake.api.dto.IntakeCheck;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.dto.response.IntakeTypeDetailResponse;
import com.bandup.modules.intake.dto.response.IntakeTypeResponse;

import tools.jackson.databind.JsonNode;

import java.util.List;
import java.util.Set;
import java.util.UUID;

/** The types of content other modules declared, and how JSON becomes one of them. */
public interface IntakeTypeService {
    /**
     * @param data null when the JSON could not be read; the findings then say why
     */
    record Checked<T>(T data, List<IntakeFinding> findings) {
        public boolean accepted() {
            return data != null && findings.stream().noneMatch(IntakeFinding::blocking);
        }
    }

    /**
     * @param bulk whether it is asked with a bulk token
     */
    List<IntakeTypeResponse> list(UUID userId, boolean bulk);

    IntakeTypeDetailResponse get(String code);

    /** Throws UNKNOWN_TYPE. */
    IntakeHandler<?> require(String code);

    /**
     * What this person may send. Throws BULK_TOKEN_REQUIRED or FORBIDDEN when they may not.
     *
     * @param bulk as for {@link #list}
     */
    IntakeHandler<?> requireSendable(UUID senderId, boolean bulk, String code);

    /** The codes of the types these permissions let somebody review. */
    List<String> reviewable(Set<String> permissions);

    /** Reads each item alone, so one with a wrong type or a missing field spoils no other. */
    <T> List<Checked<T>> read(IntakeHandler<T> handler, List<JsonNode> items);

    /** Reads, then asks the module that owns the type. */
    <T> List<Checked<T>> check(IntakeHandler<T> handler, IntakeCheck check, List<JsonNode> items);
}
