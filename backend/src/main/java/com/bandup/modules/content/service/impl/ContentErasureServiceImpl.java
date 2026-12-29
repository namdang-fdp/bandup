package com.bandup.modules.content.service.impl;

import static com.bandup.infrastructure.erasure.ErasureStep.anonymise;
import static com.bandup.infrastructure.erasure.ErasureStep.delete;
import static com.bandup.infrastructure.erasure.ErasureStep.forget;
import static com.bandup.infrastructure.erasure.ErasureStep.update;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.erasure.ErasureStep;
import com.bandup.infrastructure.erasure.SchemaEraser;
import com.bandup.infrastructure.erasure.SchemaEraser.FileColumn;
import com.bandup.infrastructure.erasure.SchemaErasers;
import com.bandup.modules.content.event.SourcesErasedEvent;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Tests and lessons one person made, with everything they were made from. */
@Service
public class ContentErasureServiceImpl implements PersonalData {
    private static final String TESTS = "(SELECT id FROM test WHERE created_by = :user)";
    private static final String SECTIONS =
            "(SELECT id FROM section WHERE test_id IN " + TESTS + ")";
    private static final String GROUPS =
            "(SELECT id FROM question_group WHERE section_id IN " + SECTIONS + ")";
    private static final String MADE = "requested_by = :user OR test_id IN " + TESTS;

    private static final List<ErasureStep> STEPS =
            List.of(
                    delete("question_flag", "reporter_id = :user AND status = 'OPEN'"),
                    update(
                            "question_flag",
                            "reporter_id = NULL, note = NULL",
                            "reporter_id = :user"),
                    forget("question_flag", "resolved_by"),
                    delete("generation_try", "user_id = :user"),
                    delete("running_ai_work", "user_id = :user"),
                    delete(
                            "import_file",
                            "import_job_id IN (SELECT id FROM import_job WHERE " + MADE + ")",
                            "object_key"),
                    delete("import_job", MADE),
                    delete(
                            "generation_audio",
                            "generation_id IN (SELECT id FROM generation_job WHERE " + MADE + ")",
                            "object_key"),
                    delete("generation_job", MADE),
                    delete("question_flag", "test_id IN " + TESTS),
                    delete(
                            "media_asset",
                            "section_id IN "
                                    + SECTIONS
                                    + " OR group_id IN "
                                    + GROUPS
                                    + " OR question_id IN (SELECT id FROM question WHERE group_id IN "
                                    + GROUPS
                                    + ")",
                            "object_key"),
                    delete("question", "group_id IN " + GROUPS),
                    delete("question_group", "section_id IN " + SECTIONS),
                    delete("section", "test_id IN " + TESTS),
                    delete(
                            "test_snapshot_file",
                            "snapshot_id IN (SELECT id FROM test_snapshot WHERE test_id IN "
                                    + TESTS
                                    + ")",
                            "object_key"),
                    // A version somebody else made later stands on its own.
                    update(
                            "test",
                            "derived_from_test_id = NULL",
                            "derived_from_test_id IN " + TESTS));

    private final SchemaEraser eraser;
    private final ApplicationEventPublisher events;

    ContentErasureServiceImpl(SchemaErasers erasers, ApplicationEventPublisher events) {
        eraser =
                erasers.of(
                        "content",
                        new FileColumn("media_asset", "object_key"),
                        new FileColumn("test_snapshot_file", "object_key"),
                        new FileColumn("import_file", "object_key"),
                        new FileColumn("generation_audio", "object_key"),
                        new FileColumn("lesson", "media_object_key"),
                        new FileColumn("lesson", "poster_object_key"));
        this.events = events;
    }

    @Override
    public String part() {
        return "content";
    }

    @Override
    public Map<String, Long> count(UUID userId) {
        return Map.of(
                "tests",
                eraser.count("test", "created_by = :user", userId),
                "lessons",
                eraser.count("lesson", "created_by = :user", userId));
    }

    @Override
    public void erase(UUID userId) {
        eraser.run(userId, STEPS);
        eraser.delete(
                userId,
                delete("lesson", "created_by = :user", "media_object_key", "poster_object_key"),
                this::tell);
        eraser.delete(userId, delete("test", "created_by = :user"), this::tell);
        // The steps others took on their own tests. Those on the tests above are gone.
        eraser.run(userId, List.of(anonymise("test_review", "actor_id")));
        eraser.deleteFiles(userId);
    }

    /** In the transaction that deletes them, so practice always hears of it and never too early. */
    private void tell(List<UUID> sourceIds) {
        events.publishEvent(new SourcesErasedEvent(UUID.randomUUID(), sourceIds));
    }
}
