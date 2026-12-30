package com.bandup.modules.practice.service.impl;

import static com.bandup.infrastructure.erasure.ErasureStep.anonymise;
import static com.bandup.infrastructure.erasure.ErasureStep.delete;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.erasure.ErasureStep;
import com.bandup.infrastructure.erasure.SchemaEraser;
import com.bandup.infrastructure.erasure.SchemaEraser.FileColumn;
import com.bandup.infrastructure.erasure.SchemaErasers;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Attempts, talks and repeated sentences of one learner, with the recordings. */
@Service
public class PracticeErasureServiceImpl implements PersonalData {
    private static final String ATTEMPTS = "(SELECT id FROM attempt WHERE user_id = :user)";
    private static final String SECTIONS =
            "(SELECT id FROM attempt_section WHERE attempt_id IN " + ATTEMPTS + ")";
    private static final String SESSIONS =
            "(SELECT id FROM speaking_session WHERE user_id = :user)";

    private static final List<ErasureStep> STEPS =
            List.of(
                    delete(
                            "ai_grading",
                            "speaking_session_id IN "
                                    + SESSIONS
                                    + " OR answer_id IN (SELECT id FROM answer WHERE attempt_section_id IN "
                                    + SECTIONS
                                    + ")"),
                    delete("score_result", "attempt_id IN " + ATTEMPTS),
                    delete("mock_exam_run", "attempt_id IN " + ATTEMPTS),
                    delete(
                            "speaking_try",
                            "answer_id IN (SELECT id FROM speaking_answer WHERE session_id IN "
                                    + SESSIONS
                                    + ")",
                            "recording_key"),
                    delete(
                            "speaking_answer",
                            "session_id IN " + SESSIONS,
                            "recording_key",
                            "better_voice_key"),
                    delete("speaking_queue", "user_id = :user"),
                    delete("speaking_session", "user_id = :user"),
                    delete("answer", "attempt_section_id IN " + SECTIONS),
                    delete("section_marks", "attempt_section_id IN " + SECTIONS),
                    delete("attempt_section", "attempt_id IN " + ATTEMPTS),
                    delete("attempt", "user_id = :user"),
                    delete("sentence_try", "user_id = :user"),
                    delete("sentence_practice", "user_id = :user"),
                    // Talks of others with a shared examiner stay, without the examiner.
                    delete(
                            "examiner",
                            "owner_id = :user",
                            "source_key",
                            "model_key",
                            "portrait_key"),
                    anonymise("placement_paper", "chosen_by"));

    private final SchemaEraser eraser;

    PracticeErasureServiceImpl(SchemaErasers erasers) {
        eraser =
                erasers.of(
                        "practice",
                        new FileColumn("speaking_answer", "recording_key"),
                        new FileColumn("speaking_answer", "better_voice_key"),
                        new FileColumn("speaking_try", "recording_key"),
                        new FileColumn("examiner", "source_key"),
                        new FileColumn("examiner", "model_key"),
                        new FileColumn("examiner", "portrait_key"),
                        new FileColumn("voice_sample", "object_key"));
    }

    @Override
    public String part() {
        return "practice";
    }

    @Override
    public Map<String, Long> count(UUID userId) {
        return Map.of(
                "attempts",
                eraser.count("attempt", "user_id = :user", userId),
                "talks",
                eraser.count("speaking_session", "user_id = :user", userId));
    }

    @Override
    public void erase(UUID userId) {
        eraser.run(userId, STEPS);
        eraser.deleteFiles(userId);
    }
}
