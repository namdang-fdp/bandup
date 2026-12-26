package com.bandup.modules.practice.speaking.entity;

import com.bandup.modules.practice.speaking.enumType.SpeakingMode;
import com.bandup.modules.practice.speaking.enumType.SpeakingRoom;

import java.util.List;
import java.util.UUID;

/**
 * Who speaks about what.
 *
 * @param sectionIds speaking parts of the test; none means all of them
 * @param examinerId null for a room without a face
 * @param attemptSectionId when the session answers a part of an attempt. The caller has checked
 *     that the attempt belongs to the user, and settles the use of the plan itself
 */
public record SpeakingOrder(
        UUID userId,
        UUID testId,
        List<UUID> sectionIds,
        SpeakingMode mode,
        UUID examinerId,
        String voice,
        SpeakingRoom room,
        UUID attemptSectionId) {}
