package com.bandup.modules.engagement;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.practice.PracticeApiTestBase;

import org.junit.jupiter.api.BeforeEach;

import tools.jackson.databind.JsonNode;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Reuses the running application of the catalog tests. */
abstract class HabitTestBase extends PracticeApiTestBase {
    static final String HABIT = "/habit";
    static final String SETTINGS = "/habit/settings";

    UUID learner;

    @BeforeEach
    void clearHabits() {
        for (String table :
                List.of(
                        "activity",
                        "daily_activity",
                        "goal_setting",
                        "reminder",
                        "xp_item",
                        "xp_total",
                        "badge",
                        "notification")) jdbc.update("DELETE FROM engagement." + table);
        learner = UUID.fromString(userId("learner"));
    }

    JsonNode habit(String user) {
        return api.send("GET", HABIT, user, null).data();
    }

    Reply save(String user, int goal, boolean remind, String time) {
        var body = JSON.createObjectNode().put("goalMinutes", goal);
        body.put("reminderEnabled", remind).put("reminderTime", time);
        return api.send("PUT", SETTINGS, user, body.toString());
    }

    void studied(LocalDate day, int minutes, int target) {
        jdbc.update(
                "INSERT INTO engagement.daily_activity"
                        + " (id, user_id, activity_date, minutes, reviews_done, exercises_done, target_minutes, goal_met, updated_at)"
                        + " VALUES (gen_random_uuid(), ?, ?, ?, 1, 0, ?, ?, now())",
                learner,
                day,
                minutes,
                target,
                minutes >= target);
    }

    void moveTo(String zone) {
        api.send(
                "PUT",
                "/profile",
                "learner",
                "{\"displayName\":\"An\",\"explanationLocale\":\"vi\",\"timezone\":\""
                        + zone
                        + "\"}");
    }

    int habitRows(String where) {
        return jdbc.queryForObject("SELECT count(*) FROM engagement." + where, Integer.class);
    }
}
