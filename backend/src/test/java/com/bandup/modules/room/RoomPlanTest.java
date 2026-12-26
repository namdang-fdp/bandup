package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.CommittedEvents;
import com.bandup.modules.room.event.StudyReminderEvent;
import com.bandup.modules.room.service.PlanService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

/** Planned study times: who may plan, who is reminded, and whose scores the others see. */
class RoomPlanTest extends RoomTestBase {
    @Autowired PlanService plans;

    private static String plan(String title, Instant startsAt, String repeats, String testId) {
        return """
        {"title":"%s","startsAt":"%s","minutes":60,"repeats":"%s","testId":%s}
        """
                .formatted(title, startsAt, repeats, testId == null ? null : "\"" + testId + "\"");
    }

    private static Instant in(Duration time) {
        return Instant.now().truncatedTo(ChronoUnit.SECONDS).plus(time);
    }

    private String planned(String host, String roomId, Instant at, String repeats, String testId) {
        return ok(post(host, "/rooms/" + roomId + "/plans", plan("Reading", at, repeats, testId)))
                .path("id")
                .asString();
    }

    /** As if the plan were this much older. */
    private void pass(Duration time) {
        jdbc.update(
                "UPDATE room.study_plan SET first_at = first_at - make_interval(secs => ?),"
                        + " starts_at = starts_at - make_interval(secs => ?),"
                        + " ends_at = ends_at - make_interval(secs => ?),"
                        + " remind_at = remind_at - make_interval(secs => ?)",
                time.toSeconds(),
                time.toSeconds(),
                time.toSeconds(),
                time.toSeconds());
    }

    @Test
    void theHostPlansAndEverybodySeesIt() {
        String id = together("anna", "binh");
        String path = "/rooms/" + id + "/plans";
        var guest = visit("binh", id);
        var at = in(Duration.ofDays(1));
        refused(post("binh", path, plan("Mine", at, "NONE", null)), 403, "NOT_HOST");
        refused(get("cuong", path), 404, "NOT_FOUND");
        String plan = planned("anna", id, at, "WEEKLY", null);
        guest.await("changed", frame -> frame.path("part").asString().equals("PLANS"));
        var seen = ok(get("binh", path)).get(0);
        assertThat(seen.path("startsAt").asString()).isEqualTo(at.toString());
        assertThat(seen.path("endsAt").asString()).isEqualTo(at.plusSeconds(3600).toString());
        assertThat(seen.path("reminding").asBoolean()).isFalse();
        assertThat(seen.path("boardSince").isNull()).isTrue();
        assertThat(ok(get("binh", "/rooms?view=MINE")).get(0).path("nextPlanAt").asString())
                .isEqualTo(at.toString());

        ok(put("anna", path + "/" + plan, plan("Writing", at, "WEEKLY", null)));
        assertThat(each(ok(get("binh", path)), "title")).containsExactly("Writing");
        refused(delete("binh", path + "/" + plan), 403, "NOT_HOST");
        ok(delete("anna", path + "/" + plan));
        assertThat(ok(get("binh", path))).isEmpty();
    }

    @Test
    void aPlanNeedsATimeToComeAndATestThatExists() {
        String id = together("anna");
        String path = "/rooms/" + id + "/plans";
        refused(
                post("anna", path, plan("Late", in(Duration.ofMinutes(-1)), "NONE", null)),
                400,
                "PLAN_TIME_INVALID");
        refused(
                post("anna", path, plan("Far", in(Duration.ofDays(400)), "NONE", null)),
                400,
                "PLAN_TIME_INVALID");
        refused(
                post(
                        "anna",
                        path,
                        plan(
                                "Ghost",
                                in(Duration.ofDays(1)),
                                "NONE",
                                UUID.randomUUID().toString())),
                404,
                "NOT_FOUND");
        // One of another room is not found here.
        String other = together("binh");
        String theirs = planned("binh", other, in(Duration.ofDays(1)), "NONE", null);
        refused(delete("anna", path + "/" + theirs), 404, "NOT_FOUND");
        refused(put("anna", path + "/" + theirs + "/reminder", null), 404, "NOT_FOUND");
    }

    @Test
    void aRoomHoldsTwentyPlans() {
        String id = together("anna");
        var at = in(Duration.ofDays(1));
        String first = planned("anna", id, at, "NONE", null);
        jdbc.update(
                "INSERT INTO room.study_plan SELECT gen_random_uuid(), room_id, created_by, title, repeats,"
                        + " first_at, zone, minutes, test_id, starts_at, ends_at, remind_at, created_at,"
                        + " updated_at FROM room.study_plan, generate_series(1, 19) WHERE id = ?::uuid",
                first);
        refused(
                post("anna", "/rooms/" + id + "/plans", plan("More", at, "NONE", null)),
                409,
                "TOO_MANY_PLANS");
    }

    @Test
    void onlyWhoAskedIsRemindedAndOnlyOnce() {
        String id = together("anna", "binh", "cuong", "dung");
        String plan = planned("anna", id, in(Duration.ofMinutes(30)), "DAILY", null);
        String reminder = "/rooms/" + id + "/plans/" + plan + "/reminder";
        for (String user : List.of("binh", "cuong", "dung", "binh")) ok(put(user, reminder, null));
        ok(delete("cuong", reminder));
        ok(delete("dung", "/rooms/" + id + "/people/" + userId("dung")));
        assertThat(ok(get("binh", "/rooms/" + id + "/plans")).get(0).path("reminding").asBoolean())
                .isTrue();
        // Anywhere in BandUp, the room does not have to be open.
        assertThat(ok(get("binh", "/rooms/features")).path("reminded").asBoolean()).isTrue();
        assertThat(ok(get("cuong", "/rooms/features")).path("reminded").asBoolean()).isFalse();
        assertThat(ok(get("dung", "/rooms/features")).path("reminded").asBoolean()).isFalse();
        var binh = connect("binh");
        var cuong = connect("cuong");
        var dung = connect("dung");
        plans.tick(Instant.now());
        assertThat(binh.frames("reminder")).isEmpty();

        pass(Duration.ofMinutes(20));
        try (var events = new CommittedEvents<>(context, StudyReminderEvent.class)) {
            plans.tick(Instant.now());
            plans.tick(Instant.now());
            assertThat(events.all())
                    .extracting(StudyReminderEvent::userId)
                    .containsExactly(UUID.fromString(userId("binh")));
        }
        var told = binh.await("reminder");
        assertThat(told.at("/data/roomId").asString()).isEqualTo(id);
        assertThat(told.at("/data/title").asString()).isEqualTo("Reading");
        assertThat(binh.frames("reminder")).hasSize(1);
        assertThat(cuong.frames("reminder")).isEmpty();
        assertThat(dung.frames("reminder")).isEmpty();

        // Tomorrow again.
        pass(Duration.ofMinutes(70));
        plans.tick(Instant.now());
        pass(Duration.ofHours(24).minusMinutes(65));
        plans.tick(Instant.now());
        eventually(() -> assertThat(binh.frames("reminder")).hasSize(2));
    }

    @Test
    void nobodyIsRemindedOfWhatHasBegun() {
        String id = together("anna");
        String plan = planned("anna", id, in(Duration.ofMinutes(30)), "NONE", null);
        ok(put("anna", "/rooms/" + id + "/plans/" + plan + "/reminder", null));
        pass(Duration.ofMinutes(31));
        try (var events = new CommittedEvents<>(context, StudyReminderEvent.class)) {
            plans.tick(Instant.now());
            assertThat(events.all()).isEmpty();
        }
    }

    @Test
    void onlySharedScoresAreSeenAndTheyCanBeTakenBack() {
        String id = together("anna", "binh", "cuong");
        String testId = test("Mock test 1");
        String plan = planned("anna", id, in(Duration.ofMinutes(50)), "NONE", testId);
        String path = "/rooms/" + id + "/plans/" + plan;
        var seen = ok(get("binh", "/rooms/" + id + "/plans")).get(0);
        assertThat(seen.at("/test/title").asString()).isEqualTo("Mock test 1");
        assertThat(seen.path("boardSince").isNull()).isFalse();

        String done = attempt("binh", testId, Instant.now());
        attempt("cuong", testId, Instant.now());
        assertThat(ok(get("anna", path + "/scores"))).isEmpty();
        ok(put("binh", path + "/score", share(done)));
        var board = ok(get("anna", path + "/scores"));
        assertThat(each(board, "userId")).containsExactly(userId("binh"));
        assertThat(board.get(0).at("/scores/0/scaledScore").asDouble()).isEqualTo(7.5);
        assertThat(board.get(0).path("me").asBoolean()).isFalse();
        assertThat(ok(get("binh", path + "/scores")).get(0).path("me").asBoolean()).isTrue();

        ok(delete("binh", path + "/score"));
        ok(delete("binh", path + "/score"));
        assertThat(ok(get("anna", path + "/scores"))).isEmpty();
        // Whoever leaves takes the score along.
        ok(put("binh", path + "/score", share(done)));
        ok(delete("binh", "/rooms/" + id + "/people/" + userId("binh")));
        assertThat(ok(get("anna", path + "/scores"))).isEmpty();
    }

    @Test
    void onlyAnOwnAttemptAtThisTestAndTimeCounts() {
        String id = together("anna", "binh");
        String testId = test("Mock test 2");
        String plan = planned("anna", id, in(Duration.ofMinutes(50)), "NONE", testId);
        String path = "/rooms/" + id + "/plans/" + plan + "/score";
        var now = Instant.now();
        refused(put("binh", path, share(attempt("anna", testId, now))), 404, "NOT_FOUND");
        refused(put("binh", path, share(UUID.randomUUID().toString())), 404, "NOT_FOUND");
        for (String wrong :
                List.of(
                        attempt("binh", test("Another"), now),
                        attempt("binh", testId, null),
                        attempt("binh", testId, now.minus(Duration.ofMinutes(11)))))
            refused(put("binh", path, share(wrong)), 409, "ATTEMPT_NOT_PLANNED");
    }

    @Test
    void whoBlockedSomebodyDoesNotSeeTheirScore() {
        String id = together("anna", "binh", "cuong");
        String testId = test("Mock test 3");
        String plan = planned("anna", id, in(Duration.ofMinutes(50)), "NONE", testId);
        String path = "/rooms/" + id + "/plans/" + plan;
        ok(put("binh", path + "/score", share(attempt("binh", testId, Instant.now()))));
        block("cuong", "binh");
        assertThat(ok(get("cuong", path + "/scores"))).isEmpty();
        assertThat(ok(get("anna", path + "/scores"))).hasSize(1);
    }

    @Test
    void eachRoundHasItsOwnBoardAndANewNameKeepsIt() {
        String id = together("anna");
        String testId = test("Mock test 4");
        var at = in(Duration.ofMinutes(50));
        String plan = planned("anna", id, at, "DAILY", testId);
        String path = "/rooms/" + id + "/plans/" + plan;
        ok(put("anna", path + "/score", share(attempt("anna", testId, Instant.now()))));
        ok(put("anna", path, plan("Renamed", at, "DAILY", testId)));
        assertThat(ok(get("anna", path + "/scores"))).hasSize(1);
        jdbc.update("UPDATE room.plan_score SET starts_at = starts_at - interval '1 day'");
        assertThat(ok(get("anna", path + "/scores"))).isEmpty();
    }

    @Test
    void oldPlansAndThoseOfClosedRoomsGo() {
        String id = together("anna");
        planned("anna", id, in(Duration.ofMinutes(5)), "NONE", null);
        planned("anna", id, in(Duration.ofMinutes(5)), "WEEKLY", null);
        pass(Duration.ofDays(8));
        plans.tick(Instant.now());
        plans.keep(Instant.now());
        assertThat(each(ok(get("anna", "/rooms/" + id + "/plans")), "repeats"))
                .containsExactly("WEEKLY");
        ok(delete("anna", "/rooms/" + id));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM room.study_plan", Integer.class))
                .isZero();
    }

    private static String share(String attemptId) {
        return "{\"attemptId\":\"" + attemptId + "\"}";
    }
}
