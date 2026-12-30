package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.common.standing.LearnerStandings;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

/** What the signs over people's heads say. */
class AlleyPeopleTest extends AlleyTestBase {
    @Autowired LearnerStandings learners;

    private JsonNode sign(String reader, String alley, String person) {
        return ok(get(reader, "/alleys/" + alley + "/people"))
                .valueStream()
                .filter(row -> row.path("userId").asString().equals(userId(person)))
                .findFirst()
                .orElse(null);
    }

    private void studied(String user, int days) {
        var today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        for (int i = 0; i < days; i++)
            jdbc.update(
                    "INSERT INTO engagement.daily_activity (id, user_id, activity_date, minutes,"
                            + " reviews_done, exercises_done, goal_met, updated_at)"
                            + " VALUES (gen_random_uuid(), ?::uuid, ?, 5, 0, 1, false, now())",
                    userId(user),
                    today.minusDays(i));
    }

    /** Nobody has a public page until they choose to. */
    private void publish(String user) {
        jdbc.update(
                "UPDATE identity.app_user SET handle = ?, visible = true WHERE id = ?::uuid",
                user + "-page",
                userId(user));
    }

    private void league(String user, String division, boolean joined) {
        jdbc.update(
                "INSERT INTO engagement.league_member (user_id, division, joined_at)"
                        + " VALUES (?::uuid, ?, CASE WHEN ? THEN now() END)",
                userId(user),
                division,
                joined);
    }

    @Test
    void signsShowStreakLeagueAndFriendship() {
        publish("binh");
        studied("binh", 3);
        league("binh", "GOLD", true);
        befriend("an", "binh");
        String alley = stroll("an");
        stroll("binh");
        var sign = sign("an", alley, "binh");
        assertThat(sign.path("displayName").asString()).isNotBlank();
        assertThat(sign.path("streak").asInt()).isEqualTo(3);
        assertThat(sign.path("division").asString()).isEqualTo("GOLD");
        assertThat(sign.path("planCode").isNull()).isTrue();
        assertThat(sign.path("handle").asString()).isEqualTo("binh-page");
        assertThat(sign.path("friend").asBoolean()).isTrue();
        assertThat(sign.path("nameOnly").asBoolean()).isFalse();
        assertThat(sign("binh", alley, "binh").path("me").asBoolean()).isTrue();
        assertThat(sign("binh", alley, "binh").path("canChoose").asBoolean()).isTrue();
        assertThat(sign.path("canChoose").asBoolean()).as("not for others").isFalse();
        assertThat(sign("an", alley, "an").path("canChoose").asBoolean()).as("hidden").isFalse();
    }

    @Test
    void whoLeftTheLeagueHasNoDivision() {
        league("an", "SILVER", false);
        var id = UUID.fromString(userId("an"));
        var standing = learners.standings(List.of(id)).get(id);
        assertThat(standing.division()).isNull();
        assertThat(standing.streak()).isZero();
    }

    @Test
    void aNameIsEnoughForWhoWantsThatAndForHiddenPages() {
        publish("binh");
        studied("binh", 3);
        String alley = stroll("an");
        var binh = page("binh");
        var an = connect("an").join("alley:" + alley);
        an.await("joined");
        ok(put("binh", "/alleys/choice", "{\"nameOnly\":true}"));
        an.await("changed", f -> f.path("part").asString().equals("PEOPLE"));
        var sign = sign("an", alley, "binh");
        assertThat(sign.path("nameOnly").asBoolean()).isTrue();
        assertThat(sign.path("displayName").asString()).isNotBlank();
        for (String field : List.of("handle", "streak", "division", "planCode"))
            assertThat(sign.path(field).isNull()).as(field).isTrue();

        ok(delete("binh", "/alleys/" + alley + "/visits/" + binh.visit()));
        stroll("binh");
        assertThat(sign("an", alley, "binh").path("nameOnly").asBoolean()).as("kept").isTrue();
        ok(put("binh", "/alleys/choice", "{\"nameOnly\":false}"));
        assertThat(sign("an", alley, "binh").path("streak").asInt()).isEqualTo(3);

        jdbc.update(
                "UPDATE identity.app_user SET visible = false WHERE id = ?::uuid", userId("binh"));
        assertThat(sign("an", alley, "binh").path("nameOnly").asBoolean()).isTrue();
        refused(put("an", "/alleys/choice", "{}"), 400, "INVALID_REQUEST");
    }

    @Test
    void onlyThoseInItReadThemAndABlockLeavesOneOut() {
        String alley = stroll("an");
        stroll("binh");
        refused(get("chi", "/alleys/" + alley + "/people"), 404, "NOT_FOUND");
        String room = open("chi", "PUBLIC", 4);
        refused(get("chi", "/alleys/" + room + "/people"), 404, "NOT_FOUND");
        block("binh", "an");
        assertThat(sign("an", alley, "binh")).isNull();
        assertThat(sign("binh", alley, "an")).isNull();
    }
}
