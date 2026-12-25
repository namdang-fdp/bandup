package com.bandup.modules.engagement;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient;
import com.bandup.modules.engagement.policy.StreakPolicy;

import org.junit.jupiter.api.Test;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

class HabitTest extends HabitTestBase {
    static final HttpClient HTTP = HttpClient.newHttpClient();
    static final String OFF = "/reminders/unsubscribe";

    /** Like a mail program: no cookie, no Origin, no CSRF token, a form as body. */
    HttpResponse<String> outside(String method, String path) throws Exception {
        String root = "http://localhost:" + api.port() + "/api/v1";
        return HTTP.send(
                HttpRequest.newBuilder(URI.create(root + path))
                        .method(
                                method,
                                HttpRequest.BodyPublishers.ofString("List-Unsubscribe=One-Click"))
                        .header("Content-Type", "application/x-www-form-urlencoded")
                        .build(),
                HttpResponse.BodyHandlers.ofString());
    }

    String token() {
        return jdbc.queryForObject(
                "SELECT unsubscribe_token FROM engagement.goal_setting WHERE user_id = ?",
                String.class,
                learner);
    }

    @Test
    void startsEmptyAndRemembersTheSettings() {
        var empty = habit("learner");
        assertThat(empty.path("goalMinutes").isNull()).isTrue();
        assertThat(empty.path("reminderTime").isNull()).isTrue();
        assertThat(empty.path("reminderEnabled").asBoolean()).isFalse();
        assertThat(empty.path("timezone").asString()).isEqualTo("Asia/Ho_Chi_Minh");
        assertThat(empty.path("streak").asInt()).isZero();
        assertThat(empty.path("week")).hasSize(7);

        assertThat(save("learner", 20, true, "07:30").status()).isEqualTo(200);
        var token = token();
        assertThat(token).hasSize(43);
        assertThat(save("learner", 40, false, "20:00").status()).isEqualTo(200);
        assertThat(token()).isEqualTo(token);
        var saved = habit("learner");
        assertThat(saved.path("goalMinutes").asInt()).isEqualTo(40);
        assertThat(saved.path("reminderTime").asString()).isEqualTo("20:00");
        assertThat(saved.toString()).doesNotContain(token);
        assertThat(habit("stranger").path("goalMinutes").isNull()).isTrue();
    }

    @Test
    void refusesWhatIsNotOffered() {
        for (int goal : new int[] {0, 5, 15, 600})
            assertThat(save("learner", goal, true, "20:00").status()).isEqualTo(400);
        for (String time : new String[] {"", "04:30", "20:15", "23:30", "24:00", "20:00:00"})
            assertThat(save("learner", 20, true, time).status()).as(time).isEqualTo(400);
        assertThat(api.send("PUT", SETTINGS, "learner", "{}").status()).isEqualTo(400);
        assertThat(habitRows("goal_setting")).isZero();
    }

    @Test
    void needsASessionAndAProofOfOrigin() {
        String body = "{\"goalMinutes\":20,\"reminderEnabled\":true,\"reminderTime\":\"20:00\"}";
        assertThat(api.send("GET", HABIT, null, null).status()).isEqualTo(401);
        assertThat(api.send("PUT", SETTINGS, null, body).status()).isEqualTo(401);
        assertThat(
                        api.send("PUT", SETTINGS, "learner", body, "https://evil.test", "fixture")
                                .status())
                .isEqualTo(403);
        assertThat(api.send("PUT", SETTINGS, "learner", body, ApiClient.ORIGIN, null).status())
                .isEqualTo(403);
    }

    @Test
    void showsTheStreakAndTheWeek() {
        var today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        var monday = StreakPolicy.monday(today);
        // The whole week before, and today.
        for (int back = 1; back <= 7; back++) studied(monday.minusDays(back), 20, 20);
        studied(today, 5, 20);
        var habit = habit("learner");
        long missed = ChronoUnit.DAYS.between(monday, today);
        assertThat(habit.path("streak").asInt()).isEqualTo(missed <= 1 ? 8 : 1);
        assertThat(habit.path("longestStreak").asInt()).isEqualTo(missed <= 1 ? 8 : 7);
        assertThat(habit.path("minutesToday").asInt()).isEqualTo(5);
        habit.path("week")
                .forEach(day -> {
                    var date = LocalDate.parse(day.path("date").asString());
                    String expected =
                            date.equals(today)
                                    ? "LEARNED"
                                    : date.isAfter(today)
                                            ? "AHEAD"
                                            : missed == 1 ? "RESTED" : "MISSED";
                    assertThat(day.path("status").asString())
                            .as(date.toString())
                            .isEqualTo(expected);
                });
        assertThat(habit("stranger").path("streak").asInt()).isZero();
    }

    @Test
    void theLinkOfAMailTurnsRemindersOffAndTellsNothing() throws Exception {
        save("learner", 20, true, "20:00");
        String right = OFF + "?token=" + token();
        assertThat(outside("GET", right).statusCode()).isNotEqualTo(200);
        assertThat(habit("learner").path("reminderEnabled").asBoolean()).isTrue();

        var wrong = outside("POST", OFF + "?token=" + "x".repeat(43));
        assertThat(habit("learner").path("reminderEnabled").asBoolean()).isTrue();
        var first = outside("POST", right);
        var again = outside("POST", right);
        assertThat(habit("learner").path("reminderEnabled").asBoolean()).isFalse();
        for (var answer : new HttpResponse[] {wrong, first, again}) {
            assertThat(answer.statusCode()).isEqualTo(200);
            assertThat(answer.body()).isEqualTo(first.body());
        }
        assertThat(habit("learner").path("goalMinutes").asInt()).isEqualTo(20);
    }

    /** Only the one path is open to the outside. */
    @Test
    void nothingElseIsOpen() throws Exception {
        assertThat(outside("PUT", SETTINGS).statusCode()).isEqualTo(403);
        assertThat(outside("PUT", OFF + "?token=a").statusCode()).isEqualTo(403);
        assertThat(outside("POST", OFF + "/" + UUID.randomUUID()).statusCode()).isEqualTo(403);
    }
}
