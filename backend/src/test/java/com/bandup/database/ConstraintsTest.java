package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.database.ModuleMigrations;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.sql.Connection;
import java.sql.SQLException;

/**
 * One representative case per kind of constraint in V1 (enum CHECK, numeric CHECK, cross-column
 * CHECK, UNIQUE, partial and expression UNIQUE, NULLS NOT DISTINCT). Foreign keys are switched off
 * for the session so rows can be inserted without building their parents. 23514 = CHECK, 23505 =
 * UNIQUE.
 */
class ConstraintsTest {

    private static final String CHECK = "23514";
    private static final String UNIQUE = "23505";
    private static final String U1 = "'00000000-0000-0000-0000-000000000001'";
    private static final String U2 = "'00000000-0000-0000-0000-000000000002'";
    private static final String NOW = "now()";

    private static Connection db;

    @BeforeAll
    static void migrate() throws Exception {
        var ds = PostgresTestBase.freshDatabase("constraints");
        ModuleMigrations.migrate(ds, ModuleMigrations.MIGRATION_ROOT, false);
        db = ds.getConnection();
        db.createStatement().execute("SET session_replication_role = replica");
    }

    @AfterAll
    static void close() throws Exception {
        db.close();
    }

    /** SQLState of the failure, or null if the statement succeeded. */
    private static String run(String sql) {
        try (var s = db.createStatement()) {
            s.execute(sql);
            return null;
        } catch (SQLException e) {
            return e.getSQLState();
        }
    }

    private static String profile(String user, String exam, String level) {
        return "INSERT INTO identity.learner_profile (user_id, target_exam, target_level, explanation_locale, timezone, created_at, updated_at)"
                + " VALUES ("
                + String.join(", ", user, exam, level, "'vi'", "'UTC'", NOW, NOW)
                + ")";
    }

    private static String plan(String code, String period, long price) {
        return "INSERT INTO billing.plan (id, code, name, price_vnd, period, is_active, created_at, updated_at)"
                + " VALUES (gen_random_uuid(), '"
                + code
                + "', 'n', "
                + price
                + ", '"
                + period
                + "', true, "
                + NOW
                + ", "
                + NOW
                + ")";
    }

    private static String subscription(String user, String status, String startsAt, String endsAt) {
        return "INSERT INTO billing.subscription (id, user_id, plan_id, status, source, starts_at, ends_at, created_at, updated_at)"
                + " VALUES (gen_random_uuid(), "
                + user
                + ", gen_random_uuid(), '"
                + status
                + "', 'PAYMENT', "
                + startsAt
                + ", "
                + endsAt
                + ", "
                + NOW
                + ", "
                + NOW
                + ")";
    }

    private static String friendship(String requester, String addressee) {
        return "INSERT INTO community.friendship (id, requester_id, addressee_id, status, requested_at)"
                + " VALUES (gen_random_uuid(), "
                + requester
                + ", "
                + addressee
                + ", 'PENDING', "
                + NOW
                + ")";
    }

    private static String score(String policy) {
        return "INSERT INTO practice.score_result (id, attempt_id, scoring_policy, scaled_score, scale, is_estimate, computed_at)"
                + " VALUES (gen_random_uuid(), "
                + U1
                + ", '"
                + policy
                + "', 5, 'IELTS_BAND_9', false, "
                + NOW
                + ")";
    }

    @Test
    void enumCheckRejectsAValueOutsideTheSet() {
        assertThat(run(plan("p_week", "WEEK", 1))).isEqualTo(CHECK);
        assertThat(run(plan("p_month", "MONTH", 1))).isNull();
    }

    @Test
    void examTargetIsEitherCompleteOrMissing() {
        assertThat(run(profile(U1, "NULL", "NULL"))).isNull();
        assertThat(run(profile(U2, "'VSTEP'", "NULL"))).isEqualTo(CHECK);
        assertThat(run(profile(U2, "NULL", "'B2'"))).isEqualTo(CHECK);
        assertThat(run(profile(U2, "'VSTEP'", "'B2'"))).isNull();
    }

    @Test
    void numericCheckRejectsANegativePrice() {
        assertThat(run(plan("p_neg", "MONTH", -1))).isEqualTo(CHECK);
    }

    @Test
    void plansWithoutAPriceCanNeverBeOnSale() {
        assertThat(run(plan("p_gift", "LIFETIME", 0))).isEqualTo(CHECK);
        for (String code : new String[] {"FREE", "PRO_LIFETIME"})
            assertThat(run("UPDATE billing.plan SET is_active = true WHERE code = '" + code + "'"))
                    .isEqualTo(CHECK);
    }

    @Test
    void crossColumnCheckRejectsASubscriptionThatEndsBeforeItStarts() {
        assertThat(run(subscription(U1, "EXPIRED", "'2026-02-01'", "'2026-01-01'")))
                .isEqualTo(CHECK);
    }

    @Test
    void aUserCannotBefriendThemselves() {
        assertThat(run(friendship(U1, U1))).isEqualTo(CHECK);
    }

    @Test
    void friendshipIsOneRowPerUnorderedPair() {
        assertThat(run(friendship(U1, U2))).isNull();
        assertThat(run(friendship(U2, U1))).isEqualTo(UNIQUE);
    }

    @Test
    void onlyOneActiveSubscriptionPerUser() {
        assertThat(run(subscription(U2, "ACTIVE", "'2026-01-01'", "NULL"))).isNull();
        assertThat(run(subscription(U2, "ACTIVE", "'2026-01-01'", "NULL"))).isEqualTo(UNIQUE);
        assertThat(run(subscription(U2, "EXPIRED", "'2026-01-01'", "NULL"))).isNull();
    }

    @Test
    void scoreResultTreatsNullScopeAsEqual() {
        assertThat(run(score("IELTS_V1"))).isNull();
        assertThat(run(score("IELTS_V1"))).isEqualTo(UNIQUE);
    }
}
