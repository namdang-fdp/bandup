package com.bandup.modules.practice.speaking.dto.response;

import com.bandup.modules.practice.speaking.enumType.SpeakingMode;

import java.util.List;
import java.util.UUID;

/**
 * What ai-service does in one session. It knows no exam: everything it says and waits for is here.
 * Contract: ai-service/tests/contract/speaking-room.json.
 */
public record RoomPlanResponse(
        UUID sessionId,
        UUID userId,
        SpeakingMode mode,
        String voice,
        int seconds,
        List<Part> parts,
        String closing,
        boolean resumed) {

    /** Without seconds only the whole session has a limit. */
    public record Part(int number, String code, Integer seconds, Card card, List<Turn> turns) {}

    /** What lies in front of the learner during the part. */
    public record Card(String title, String text, List<String> options, List<String> ideas) {}

    /** Without answerSeconds the examiner only says something. */
    public record Turn(String say, UUID questionId, int prepareSeconds, Integer answerSeconds) {}
}
