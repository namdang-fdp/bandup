package com.bandup.modules.vocabulary.service.impl;

import static com.bandup.infrastructure.erasure.ErasureStep.anonymise;
import static com.bandup.infrastructure.erasure.ErasureStep.delete;
import static com.bandup.infrastructure.erasure.ErasureStep.forget;
import static com.bandup.infrastructure.erasure.ErasureStep.update;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.erasure.ErasureStep;
import com.bandup.infrastructure.erasure.SchemaEraser;
import com.bandup.infrastructure.erasure.SchemaEraser.FileColumn;
import com.bandup.infrastructure.erasure.SchemaErasers;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Decks, cards and reviews of one learner. Cards others copied are their own. */
@Service
public class VocabularyErasureServiceImpl implements PersonalData {
    private static final List<ErasureStep> STEPS =
            List.of(
                    delete("deck_flag", "reporter_id = :user AND status = 'OPEN'"),
                    update("deck_flag", "reporter_id = NULL, note = NULL", "reporter_id = :user"),
                    forget("deck_flag", "resolved_by"),
                    delete("idea_exercise", "user_id = :user", "answer_audio_key"),
                    delete("saved_word", "owner_id = :user"),
                    delete("review_state", "user_id = :user"),
                    delete("vocab_import", "user_id = :user", "object_key"),
                    delete(
                            "deck_submission",
                            "deck_id IN (SELECT id FROM deck WHERE owner_id = :user)",
                            "cover_object_key"),
                    delete("vocab_item", "owner_id = :user", "audio_key"),
                    delete("deck", "owner_id = :user", "cover_object_key"),
                    anonymise("deck_review", "actor_id"));

    private final SchemaEraser eraser;

    VocabularyErasureServiceImpl(SchemaErasers erasers) {
        eraser =
                erasers.of(
                        "vocabulary",
                        new FileColumn("deck", "cover_object_key"),
                        new FileColumn("deck_submission", "cover_object_key"),
                        new FileColumn("vocab_item", "audio_key"),
                        new FileColumn("vocab_import", "object_key"),
                        new FileColumn("idea_exercise", "answer_audio_key"));
    }

    @Override
    public String part() {
        return "vocabulary";
    }

    @Override
    public Map<String, Long> count(UUID userId) {
        return Map.of(
                "decks",
                eraser.count("deck", "owner_id = :user", userId),
                "words",
                eraser.count("vocab_item", "owner_id = :user", userId));
    }

    @Override
    public void erase(UUID userId) {
        eraser.run(userId, STEPS);
        eraser.deleteFiles(userId);
    }
}
