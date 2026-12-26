package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.stream.IntStream;

/** What a learner wants to get done, alone or in front of a room. */
class StudyTasksTest extends RoomTestBase {
    private static final LocalDate TODAY = LocalDate.now(ZoneOffset.UTC);

    private void livesInUtc(String user) {
        jdbc.update(
                "UPDATE identity.learner_profile SET timezone = 'UTC' WHERE user_id = ?::uuid",
                userId(user));
    }

    private Reply add(String user, String title, LocalDate day, String roomId) {
        return post(
                user,
                "/study/tasks",
                "{\"title\":\"%s\",\"day\":\"%s\",\"roomId\":%s}"
                        .formatted(title, day, roomId == null ? null : "\"" + roomId + "\""));
    }

    private Reply change(
            String user, String taskId, String title, LocalDate day, boolean done, String roomId) {
        return put(
                user,
                "/study/tasks/" + taskId,
                "{\"title\":\"%s\",\"day\":\"%s\",\"done\":%s,\"roomId\":%s}"
                        .formatted(title, day, done, roomId == null ? null : "\"" + roomId + "\""));
    }

    @Test
    void tasksBelongToOneLearnerAndOneDay() {
        String id = ok(add("anna", " Đọc đề 3 ", TODAY, null)).path("id").asString();
        ok(add("anna", "Mai làm", TODAY.plusDays(1), null));
        assertThat(each(ok(get("anna", "/study/tasks?day=" + TODAY)), "title"))
                .containsExactly("Đọc đề 3");
        assertThat(ok(get("binh", "/study/tasks?day=" + TODAY))).isEmpty();
        refused(change("binh", id, "x", TODAY, true, null), 404, "NOT_FOUND");
        refused(delete("binh", "/study/tasks/" + id), 404, "NOT_FOUND");

        assertThat(ok(change("anna", id, "Đọc đề 4", TODAY, true, null)).path("done").asBoolean())
                .isTrue();
        assertThat(ok(change("anna", id, "Đọc đề 4", TODAY, false, null)).path("done").asBoolean())
                .isFalse();
        ok(delete("anna", "/study/tasks/" + id));
        assertThat(ok(get("anna", "/study/tasks?day=" + TODAY))).isEmpty();
    }

    @Test
    void theRoomSeesOnlyWhatIsShownToIt() {
        String id = together("anna", "binh");
        livesInUtc("anna");
        var tab = visit("binh", id);
        ok(add("anna", "riêng", TODAY, null));
        tab.forget();
        String shown = ok(add("anna", "chung", TODAY, id)).path("id").asString();
        tab.await("changed", frame -> frame.path("part").asString().equals("TASKS"));
        ok(add("anna", "ngày mai", TODAY.plusDays(1), id));
        var seen = ok(get("binh", "/rooms/" + id + "/tasks"));
        assertThat(each(seen, "title")).containsExactly("chung");
        assertThat(seen.get(0).path("displayName").asString()).isEqualTo("anna");

        ok(change("anna", shown, "chung", TODAY, true, null));
        assertThat(ok(get("binh", "/rooms/" + id + "/tasks"))).isEmpty();
        refused(add("cuong", "x", TODAY, id), 404, "NOT_FOUND");
        refused(get("cuong", "/rooms/" + id + "/tasks"), 404, "NOT_FOUND");
    }

    @Test
    void sharingEndsWithTheStayAndWithABlock() {
        String id = together("anna", "binh", "chi");
        livesInUtc("binh");
        ok(add("binh", "chung", TODAY, id));
        block("chi", "binh");
        assertThat(ok(get("chi", "/rooms/" + id + "/tasks"))).isEmpty();
        assertThat(ok(get("anna", "/rooms/" + id + "/tasks"))).hasSize(1);
        ok(delete("binh", "/rooms/" + id + "/people/" + userId("binh")));
        ok(enter("binh", id, null));
        assertThat(ok(get("anna", "/rooms/" + id + "/tasks"))).as("not again by itself").isEmpty();
        assertThat(ok(get("binh", "/study/tasks?day=" + TODAY))).hasSize(1);
    }

    @Test
    void thereAreLimits() {
        refused(add("anna", " ", TODAY, null), 400, "INVALID_REQUEST");
        refused(add("anna", "x".repeat(121), TODAY, null), 400, "INVALID_REQUEST");
        refused(add("anna", "x", TODAY.plusYears(2), null), 400, "INVALID_REQUEST");
        String user = userId("anna");
        IntStream.range(0, 50)
                .forEach(i ->
                        jdbc.update(
                                "INSERT INTO room.study_task (id, user_id, title, day, created_at, updated_at)"
                                        + " VALUES (gen_random_uuid(), ?::uuid, 'x', ?::date, now(), now())",
                                user,
                                TODAY.toString()));
        refused(add("anna", "x", TODAY, null), 409, "TOO_MANY_TASKS");
        String tomorrow = ok(add("anna", "x", TODAY.plusDays(1), null)).path("id").asString();
        refused(change("anna", tomorrow, "x", TODAY, false, null), 409, "TOO_MANY_TASKS");
    }
}
