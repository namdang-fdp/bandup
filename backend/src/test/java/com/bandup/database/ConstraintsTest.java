package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import com.bandup.infrastructure.database.ModuleMigrations;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.jdbc.core.JdbcTemplate;

/** Bad data is rejected by the database, good data is accepted. 23514 = CHECK, 23505 = UNIQUE. */
class ConstraintsTest {

    private static final String CHECK = "23514";
    private static final String UNIQUE = "23505";
    private static final String T = "2026-01-01 00:00:00+00";

    private static Rows rows;

    @BeforeAll
    static void migrate() throws Exception {
        var ds = PostgresTestBase.freshDatabase("constraints");
        ModuleMigrations.migrate(ds, ModuleMigrations.MIGRATION_ROOT, false);
        rows = new Rows(new JdbcTemplate(ds));
    }

    private static String stateOf(Runnable insert) {
        try {
            insert.run();
            return null;
        } catch (RuntimeException e) {
            return Rows.sqlState(e);
        }
    }

    // ---- closed value sets -------------------------------------------------------------------

    static Stream<Arguments> domains() {
        return CheckDomains.ALL.stream().map(Arguments::of);
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("domains")
    void closedValueSetIsEnforced(String domain) {
        String[] parts = domain.split("=", 2);
        String column = parts[0].substring(parts[0].lastIndexOf('.') + 1);
        String table = parts[0].substring(0, parts[0].lastIndexOf('.'));

        for (String value : parts[1].split("\\|")) {
            assertThatCode(() -> rows.insert(table, overrides(table, column, value)))
                    .as("%s accepts %s", domain, value)
                    .doesNotThrowAnyException();
        }
        assertThat(stateOf(() -> rows.insert(table, overrides(table, column, "INVALID_VALUE"))))
                .as("%s rejects a value outside the set", domain)
                .isEqualTo(CHECK);
    }

    /**
     * The probed column plus whatever the table needs to be valid otherwise: media_asset and ai_grading
     * require exactly one parent, and a published test requires published_at (its own rule, tested below).
     */
    private static Map<String, Object> overrides(String table, String column, String value) {
        var map = new java.util.LinkedHashMap<String, Object>();
        switch (table) {
            case "content.media_asset" -> map.put("section_id", Rows.PARENT);
            case "practice.ai_grading" -> map.put("answer_id", Rows.PARENT);
            case "content.test" -> {
                if (column.equals("status") && value.equals("PUBLISHED")) {
                    map.put("published_at", T);
                }
            }
            default -> {}
        }
        map.put(column, value);
        return map;
    }

    // ---- numeric bounds ----------------------------------------------------------------------

    static Stream<Arguments> numericBounds() {
        return Stream.of(
                Arguments.of("billing.plan", "price_vnd", "-1"),
                Arguments.of("billing.plan_feature", "monthly_quota", "-1"),
                Arguments.of("billing.payment_order", "amount_vnd", "-1"),
                Arguments.of("billing.feature_usage", "used_count", "-1"),
                Arguments.of("content.test", "duration_seconds", "0"),
                Arguments.of("content.section", "duration_seconds", "0"),
                Arguments.of("content.question", "points", "-0.5"),
                Arguments.of("content.media_asset", "duration_ms", "-1"),
                Arguments.of("content.media_asset", "size_bytes", "-1"),
                Arguments.of("content.import_file", "page_count", "-1"),
                Arguments.of("practice.attempt", "time_limit_seconds", "0"),
                Arguments.of("practice.attempt_section", "time_spent_ms", "-1"),
                Arguments.of("practice.answer", "points_awarded", "-1"),
                Arguments.of("practice.score_result", "scaled_score", "-1"),
                Arguments.of("practice.speaking_session", "duration_ms", "-1"),
                Arguments.of("vocabulary.review_state", "reps", "-1"),
                Arguments.of("vocabulary.review_state", "lapses", "-1"),
                Arguments.of("vocabulary.vocab_import", "imported_count", "-1"),
                Arguments.of("analytics.question_signal", "change_count", "-1"),
                Arguments.of("analytics.question_signal", "revisit_count", "-1"),
                Arguments.of("analytics.user_baseline", "sample_size", "-1"),
                Arguments.of("analytics.skill_progress", "sure_ratio", "1.5"),
                Arguments.of("analytics.skill_progress", "sure_ratio", "-0.1"),
                Arguments.of("analytics.question_stat", "attempt_count", "-1"),
                Arguments.of("analytics.question_stat", "correct_count", "-1"),
                Arguments.of("engagement.goal_setting", "target_minutes", "-1"),
                Arguments.of("engagement.goal_setting", "target_reviews", "-1"),
                Arguments.of("engagement.daily_activity", "minutes", "-1"),
                Arguments.of("engagement.daily_activity", "reviews_done", "-1"),
                Arguments.of("engagement.daily_activity", "exercises_done", "-1"),
                Arguments.of("engagement.streak", "current_length", "-1"),
                Arguments.of("engagement.streak", "longest_length", "-1"),
                Arguments.of("engagement.streak", "freeze_count", "-1"),
                Arguments.of("room.room", "max_members", "0"),
                Arguments.of("room.study_interval", "paused_seconds", "-1"),
                Arguments.of("community.post", "view_count", "-1"));
    }

    @ParameterizedTest(name = "{0}.{1} rejects {2}")
    @MethodSource("numericBounds")
    void numericBoundIsEnforced(String table, String column, String bad) {
        assertThat(stateOf(() -> rows.insert(table, overrides(table, column, bad)))).isEqualTo(CHECK);
        assertThatCode(() -> rows.insert(table, overrides(table, column, "1"))).doesNotThrowAnyException();
    }

    // ---- rules across columns ----------------------------------------------------------------

    @Test
    void mediaAssetBelongsToExactlyOneParent() {
        assertThat(stateOf(() -> rows.insert("content.media_asset"))).as("no parent").isEqualTo(CHECK);
        assertThat(stateOf(() -> rows.insert(
                        "content.media_asset", Map.of("section_id", Rows.PARENT, "group_id", Rows.PARENT))))
                .as("two parents")
                .isEqualTo(CHECK);
        assertThatCode(() -> rows.insert("content.media_asset", Map.of("section_id", Rows.PARENT)))
                .doesNotThrowAnyException();
    }

    @Test
    void aiGradingTargetsExactlyOneSubject() {
        assertThat(stateOf(() -> rows.insert("practice.ai_grading"))).as("no subject").isEqualTo(CHECK);
        assertThat(stateOf(() -> rows.insert(
                        "practice.ai_grading", Map.of("answer_id", Rows.PARENT, "speaking_session_id", Rows.PARENT))))
                .as("two subjects")
                .isEqualTo(CHECK);
        assertThatCode(() -> rows.insert("practice.ai_grading", Map.of("answer_id", Rows.PARENT)))
                .doesNotThrowAnyException();
        assertThatCode(() -> rows.insert("practice.ai_grading", Map.of("speaking_session_id", Rows.PARENT)))
                .doesNotThrowAnyException();
    }

    @Test
    void commentBelongsToExactlyOneTarget() {
        String someTest = java.util.UUID.randomUUID().toString();
        assertThat(stateOf(() -> rows.insert("community.comment"))).as("no target").isEqualTo(CHECK);
        assertThat(stateOf(() -> rows.insert("community.comment", Map.of("post_id", Rows.PARENT, "test_id", someTest))))
                .as("two targets")
                .isEqualTo(CHECK);
        assertThatCode(() -> rows.insert("community.comment", Map.of("post_id", Rows.PARENT))).doesNotThrowAnyException();
        assertThatCode(() -> rows.insert("community.comment", Map.of("test_id", someTest))).doesNotThrowAnyException();
    }

    @Test
    void userCannotbefriendThemselves() {
        String me = java.util.UUID.randomUUID().toString();
        assertThat(stateOf(() -> rows.insert("community.friendship", Map.of("requester_id", me, "addressee_id", me))))
                .isEqualTo(CHECK);
    }

    @Test
    void publishedTestNeedsAPublishDate() {
        assertThat(stateOf(() -> rows.insert("content.test", Map.of("status", "PUBLISHED")))).isEqualTo(CHECK);
        assertThatCode(() -> rows.insert("content.test", Map.of("status", "DRAFT"))).doesNotThrowAnyException();
    }

    @Test
    void subscriptionMustEndAfterItStarts() {
        assertThat(stateOf(() -> rows.insert(
                        "billing.subscription", Map.of("starts_at", "2026-02-01 00:00:00+00", "ends_at", "2026-01-01 00:00:00+00"))))
                .isEqualTo(CHECK);
        assertThatCode(() -> rows.insert(
                        "billing.subscription", Map.of("starts_at", "2026-01-01 00:00:00+00", "ends_at", "2026-02-01 00:00:00+00")))
                .doesNotThrowAnyException();
    }

    // ---- uniqueness (idempotency) ------------------------------------------------------------

    static Stream<Arguments> uniqueKeys() {
        return Stream.of(
                Arguments.of("billing.plan_feature", "plan_id,feature_code"),
                Arguments.of("billing.feature_usage", "user_id,feature_code,period_start"),
                Arguments.of("content.section", "test_id,order_index"),
                Arguments.of("content.question_group", "section_id,order_index"),
                Arguments.of("content.question", "group_id,order_index"),
                Arguments.of("content.topic", "exam_code,skill,slug"),
                Arguments.of("practice.attempt_section", "attempt_id,order_index"),
                Arguments.of("practice.answer", "attempt_section_id,question_id"),
                // attempt_section_id and skill stay NULL: NULLS NOT DISTINCT makes the NULLs collide.
                Arguments.of("practice.score_result", "attempt_id,scoring_policy"),
                Arguments.of("vocabulary.review_state", "user_id,vocab_item_id,direction"),
                Arguments.of("analytics.question_signal", "attempt_id,question_id"),
                Arguments.of("analytics.user_baseline", "user_id,skill,question_type"),
                Arguments.of("analytics.skill_progress", "attempt_id,skill"),
                Arguments.of("engagement.daily_activity", "user_id,activity_date"),
                Arguments.of("community.post_reaction", "post_id,user_id"));
    }

    @ParameterizedTest(name = "{0} ({1})")
    @MethodSource("uniqueKeys")
    void sameKeyTwiceIsRejected(String table, String keyColumns) {
        var first = rows.insert(table);
        Map<String, Object> key = new java.util.LinkedHashMap<>();
        for (String c : keyColumns.split(",")) {
            key.put(c, first.get(c));
        }
        assertThat(stateOf(() -> rows.insert(table, key))).isEqualTo(UNIQUE);
    }

    @Test
    void onlyOneActiveSubscriptionPerUser() {
        String user = java.util.UUID.randomUUID().toString();
        rows.insert("billing.subscription", Map.of("user_id", user, "status", "ACTIVE"));
        assertThat(stateOf(() -> rows.insert("billing.subscription", Map.of("user_id", user, "status", "ACTIVE"))))
                .isEqualTo(UNIQUE);
        assertThatCode(() -> rows.insert("billing.subscription", Map.of("user_id", user, "status", "EXPIRED")))
                .doesNotThrowAnyException();
    }

    @Test
    void aUserIsInARoomOnceAtATimeButMayRejoinAfterLeaving() {
        var first = rows.insert("room.room_member");
        Map<String, Object> same = Map.of("room_id", first.get("room_id"), "user_id", first.get("user_id"));
        assertThat(stateOf(() -> rows.insert("room.room_member", same))).isEqualTo(UNIQUE);

        var leaver = rows.insert("room.room_member", Map.of("left_at", T));
        assertThatCode(() -> rows.insert(
                        "room.room_member", Map.of("room_id", leaver.get("room_id"), "user_id", leaver.get("user_id"))))
                .doesNotThrowAnyException();
    }

    @Test
    void friendshipIsOneRowPerUnorderedPair() {
        String a = java.util.UUID.randomUUID().toString();
        String b = java.util.UUID.randomUUID().toString();
        rows.insert("community.friendship", Map.of("requester_id", a, "addressee_id", b));
        assertThat(stateOf(() -> rows.insert("community.friendship", Map.of("requester_id", b, "addressee_id", a))))
                .isEqualTo(UNIQUE);
    }
}
