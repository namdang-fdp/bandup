package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.room.policy.FocusPolicy;

import org.junit.jupiter.api.Test;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.UUID;

/** What the stretches of focus add up to, for a learner and between the members of a room. */
class StudyStatsTest extends RoomTestBase {
    /** One finished session with one stretch. */
    private void studied(String user, String roomId, Instant from, int minutes) {
        var session = UUID.randomUUID();
        var end = Timestamp.from(from.plus(Duration.ofMinutes(minutes)));
        jdbc.update(
                "INSERT INTO room.study_session (id, user_id, room_id, status, started_at, ended_at,"
                        + " last_seen_at, last_active_at, focus_seconds)"
                        + " VALUES (?, ?::uuid, ?::uuid, 'ENDED', ?, ?, ?, ?, ?)",
                session,
                userId(user),
                roomId,
                Timestamp.from(from),
                end,
                end,
                end,
                minutes * 60);
        jdbc.update(
                "INSERT INTO room.study_interval (id, study_session_id, user_id, started_at, ended_at,"
                        + " announced) VALUES (gen_random_uuid(), ?, ?::uuid, ?, ?, true)",
                session,
                userId(user),
                Timestamp.from(from),
                end);
    }

    private static ZonedDateTime today() {
        return LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"))
                .atStartOfDay(ZoneId.of("Asia/Ho_Chi_Minh"));
    }

    @Test
    void daysAndMonthsAreTheLearnersOwn() {
        var midnight = today();
        // Across midnight: ten minutes belong to the day before yesterday, twenty to yesterday.
        studied("anna", null, midnight.minusDays(1).minusMinutes(10).toInstant(), 30);
        studied("anna", null, midnight.minusDays(40).plusHours(9).toInstant(), 50);
        studied("anna", null, midnight.minusYears(2).toInstant(), 60);
        studied("binh", null, midnight.minusDays(1).plusHours(1).toInstant(), 45);
        ok(
                post(
                        "anna",
                        "/study/tasks",
                        "{\"title\":\"Đọc\",\"day\":\"%s\"}".formatted(midnight.toLocalDate())));
        jdbc.update("UPDATE room.study_task SET completed_at = now()");

        var stats = ok(get("anna", "/study/stats"));
        var days = stats.path("days");
        assertThat(days).hasSize(30);
        assertThat(days.get(29).path("day").asString())
                .isEqualTo(midnight.toLocalDate().toString());
        assertThat(days.get(28).path("seconds").asLong()).isEqualTo(20 * 60);
        assertThat(days.get(27).path("seconds").asLong()).isEqualTo(10 * 60);
        var months = stats.path("months");
        assertThat(months).hasSize(12);
        assertThat(months.get(11).path("month").asString())
                .isEqualTo(YearMonth.from(midnight).toString());
        assertThat(months.valueStream().mapToLong(month -> month.path("seconds").asLong()).sum())
                .isEqualTo(80 * 60);
        assertThat(stats.path("totalSeconds").asLong()).isEqualTo(140 * 60);
        assertThat(stats.path("longestSeconds").asLong()).isEqualTo(60 * 60);
        assertThat(stats.path("tasksDone").asInt()).isOne();
    }

    @Test
    void whatRunsRightNowCounts() {
        String id = together("anna");
        visit("anna", id);
        ok(press("anna", id, "START"));
        rewind(10);
        var stats = ok(get("anna", "/study/stats"));
        assertThat(stats.path("totalSeconds").asLong()).isBetween(600L, 620L);
        assertThat(stats.path("longestSeconds").asLong()).isBetween(600L, 620L);
        var rank = ok(get("anna", "/rooms/" + id + "/ranking")).get(0);
        assertThat(rank.path("me").asBoolean()).isTrue();
        // Early on a Monday part of it belongs to the week before.
        assertThat(rank.path("seconds").asLong()).isBetween(0L, 620L);
    }

    @Test
    void theRankingIsOfThisRoomThisWeekAndItsMembers() {
        String id = together("anna", "binh", "cuong", "dung", "em");
        String other = together("binh");
        var monday = FocusPolicy.weekStart(Instant.now());
        // Around the start of the week, so it does not matter which day it is.
        studied("anna", id, monday.minus(Duration.ofMinutes(30)), 31);
        studied("anna", id, monday.minus(Duration.ofDays(3)), 90);
        studied("binh", id, monday.minus(Duration.ofMinutes(30)), 33);
        studied("binh", other, monday.minus(Duration.ofMinutes(30)), 60);
        studied("cuong", id, monday.minus(Duration.ofMinutes(30)), 32);
        studied("dung", id, monday.minus(Duration.ofMinutes(30)), 40);
        ok(delete("dung", "/rooms/" + id + "/people/" + userId("dung")));

        var ranking = ok(get("em", "/rooms/" + id + "/ranking"));
        assertThat(each(ranking, "displayName")).containsExactly("binh", "cuong", "anna");
        assertThat(ranking.get(0).path("seconds").asLong()).isEqualTo(180);
        block("em", "binh");
        assertThat(each(ok(get("em", "/rooms/" + id + "/ranking")), "displayName"))
                .containsExactly("cuong", "anna");
        refused(get("dung", "/rooms/" + id + "/ranking"), 404, "NOT_FOUND");
    }
}
