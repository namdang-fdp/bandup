package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.CommittedEvents;
import com.bandup.SocketClient;
import com.bandup.modules.room.event.FocusFinishedEvent;
import com.bandup.modules.room.service.FocusService;
import com.bandup.modules.room.service.TimerService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;

/** The shared clock and the minutes it earns, with real sockets saying who is there. */
class RoomClockTest extends RoomTestBase {
    private static final String LENGTHS =
            """
            {"mode":"%s","focusMinutes":%d,"shortBreakMinutes":5,"longBreakMinutes":15,"rounds":4,
             "guestsControl":%s}
            """;

    @Autowired TimerService timers;
    @Autowired FocusService focus;

    private String clock(String roomId) {
        return "/rooms/" + roomId + "/timer";
    }

    private static Instant in(int minutes) {
        return Instant.now().plus(Duration.ofMinutes(minutes));
    }

    @Test
    void everybodySeesTheSameClock() {
        String id = together("anna", "binh");
        var guest = visit("binh", id);
        var before = ok(get("binh", clock(id)));
        assertThat(before.path("status").asString()).isEqualTo("IDLE");
        assertThat(before.path("mayControl").asBoolean()).isFalse();

        guest.forget();
        var started = ok(press("anna", id, "START"));
        guest.await("changed", frame -> frame.path("part").asString().equals("TIMER"));
        var seen = ok(get("binh", clock(id)));
        assertThat(seen.path("endsAt")).isEqualTo(started.path("endsAt"));
        assertThat(seen.path("status").asString()).isEqualTo("RUNNING");
        assertThat(seen.path("phase").asString()).isEqualTo("FOCUS");
    }

    @Test
    void theListTellsWhatEachRoomIsDoing() {
        String id = together("anna");
        visit("anna", id);
        assertThat(listed().path("phase").isNull()).as("nobody pressed yet").isTrue();

        var started = ok(press("anna", id, "START"));
        assertThat(listed().path("phase").asString()).isEqualTo("FOCUS");
        assertThat(listed().path("phaseEndsAt")).isEqualTo(started.path("endsAt"));

        rewind(27);
        assertThat(listed().path("phase").asString()).isEqualTo("SHORT_BREAK");

        ok(press("anna", id, "PAUSE"));
        assertThat(listed().path("phase").isNull()).isTrue();
        assertThat(listed().path("phaseEndsAt").isNull()).isTrue();
    }

    private JsonNode listed() {
        return ok(get("anna", "/rooms?view=MINE")).get(0);
    }

    @Test
    void onlyTheHostPressesUnlessTheyLetTheOthers() {
        String id = together("anna", "binh");
        refused(press("binh", id, "START"), 403, "NOT_HOST");
        refused(put("binh", clock(id), LENGTHS.formatted("POMODORO", 25, true)), 403, "NOT_HOST");
        refused(press("cuong", clock(id), 0, "START"), 404, "NOT_FOUND");
        ok(put("anna", clock(id), LENGTHS.formatted("POMODORO", 30, true)));
        assertThat(ok(press("binh", id, "START")).path("phaseSeconds").asInt()).isEqualTo(1800);
        // A guest cannot take the buttons away from the others.
        ok(put("binh", clock(id), LENGTHS.formatted("POMODORO", 30, false)));
        assertThat(ok(get("binh", clock(id))).path("guestsControl").asBoolean()).isTrue();
    }

    @Test
    void twoAtOnceMoveItOnlyOnePhase() throws Exception {
        String id = together("anna");
        int version = ok(press("anna", id, "START")).path("version").asInt();
        List<Reply> replies =
                atOnce(
                        List.of(
                                () -> press("anna", clock(id), version, "SKIP"),
                                () -> press("anna", clock(id), version, "SKIP")));
        assertThat(replies).extracting(Reply::status).containsExactlyInAnyOrder(200, 409);
        assertThat(ok(get("anna", clock(id))).path("phase").asString()).isEqualTo("SHORT_BREAK");
    }

    @Test
    void lengthsHaveLimitsAndTheModeWaitsForAStop() {
        String id = together("anna");
        refused(
                put("anna", clock(id), LENGTHS.formatted("POMODORO", 4, false)),
                400,
                "INVALID_REQUEST");
        refused(
                put("anna", clock(id), LENGTHS.formatted("POMODORO", 121, false)),
                400,
                "INVALID_REQUEST");
        ok(press("anna", id, "START"));
        refused(put("anna", clock(id), LENGTHS.formatted("FREE", 25, false)), 409, "TIMER_RUNNING");
        ok(press("anna", id, "RESET"));
        ok(put("anna", clock(id), LENGTHS.formatted("FREE", 25, false)));
        var free = ok(press("anna", id, "START"));
        assertThat(free.path("endsAt").isNull()).isTrue();
        assertThat(free.path("runningSince").asString()).isNotEmpty();
    }

    @Test
    void thePhaseEndsByItselfAndEverybodyHearsIt() {
        String id = together("anna", "binh");
        var guest = visit("binh", id);
        ok(press("anna", id, "START"));
        eventually(() -> assertThat(focusing("binh")).isTrue());
        guest.forget();
        rewind(25);
        guest.await("changed", frame -> frame.path("part").asString().equals("TIMER"));
        assertThat(ok(get("binh", clock(id))).path("phase").asString()).isEqualTo("SHORT_BREAK");
        assertThat(focused("binh")).isEqualTo(25);
        assertThat(focusing("binh")).isFalse();
        assertThat(focused("anna")).as("the host never opened the room").isZero();
    }

    @Test
    void afterARestartItIsWhereItShouldBe() {
        String id = together("anna");
        visit("anna", id);
        ok(press("anna", id, "START"));
        eventually(() -> assertThat(focusing("anna")).isTrue());
        // Focus, break, 27 minutes of the second round.
        rewind(57);
        eventually(() -> assertThat(ok(get("anna", clock(id))).path("round").asInt()).isEqualTo(2));
        eventually(() -> assertThat(focused("anna")).isEqualTo(50));
        assertThat(ok(get("anna", clock(id))).path("phase").asString()).isEqualTo("SHORT_BREAK");
    }

    @Test
    void aPauseAndABreakEarnNothing() {
        String id = together("anna");
        visit("anna", id);
        ok(press("anna", id, "START"));
        eventually(() -> assertThat(focusing("anna")).isTrue());
        rewind(10);
        ok(press("anna", id, "PAUSE"));
        rewind(100);
        assertThat(focused("anna")).isEqualTo(10);
        ok(press("anna", id, "RESUME"));
        rewind(5);
        ok(press("anna", id, "SKIP"));
        rewind(3);
        ok(press("anna", id, "RESET"));
        assertThat(focused("anna")).isEqualTo(15);
        assertThat(ok(get("anna", "/study")).path("session").isNull()).isTrue();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT focus_seconds FROM room.study_session", Integer.class))
                .isBetween(900, 905);
    }

    @Test
    void whoeverComesLateCountsFromThen() {
        String id = together("anna", "binh");
        visit("anna", id);
        ok(press("anna", id, "START"));
        eventually(() -> assertThat(focusing("anna")).isTrue());
        rewind(20);
        visit("binh", id);
        eventually(() -> assertThat(focusing("binh")).isTrue());
        ok(press("anna", id, "RESET"));
        assertThat(focused("anna")).isEqualTo(20);
        assertThat(focused("binh")).isZero();
    }

    @Test
    void twoTabsAndTwoRoomsCountOnce() {
        String first = together("anna");
        String second = together("anna");
        visit("anna", first);
        visit("anna.tab", first);
        visit("anna.other", second);
        ok(press("anna", first, "START"));
        ok(press("anna", second, "START"));
        eventually(() -> assertThat(focusing("anna")).isTrue());
        rewind(15);
        ok(press("anna", second, "RESET"));
        ok(press("anna", first, "RESET"));
        assertThat(focused("anna")).isEqualTo(15);
    }

    @Test
    void aLostConnectionStopsTheCountAtTheLastSign() {
        String id = together("anna");
        var tab = visit("anna", id);
        ok(press("anna", id, "START"));
        eventually(() -> assertThat(focusing("anna")).isTrue());
        rewind(8);
        tab.drop();
        focus.sweep(in(2));
        assertThat(focusing("anna")).as("two minutes are forgiven").isTrue();
        focus.sweep(in(4));
        assertThat(focused("anna")).isEqualTo(8);
        assertThat(focusing("anna")).isFalse();
    }

    @Test
    void aForgottenTabStopsCountingAfterAnHour() {
        String id = together("anna");
        var tab = visit("anna", id);
        ok(put("anna", clock(id), LENGTHS.formatted("FREE", 25, false)));
        ok(press("anna", id, "START"));
        eventually(() -> assertThat(focusing("anna")).isTrue());
        tab.idle();
        SocketClient.pause(1200);
        rewind(90);
        jdbc.update(
                "UPDATE room.study_session SET last_active_at = last_active_at - interval '90 minutes'");
        focus.sweep(Instant.now());
        assertThat(focused("anna")).isEqualTo(60);
        assertThat(focusing("anna")).isFalse();
    }

    @Test
    void leavingEndsIt() {
        String id = together("anna", "binh");
        visit("binh", id);
        ok(press("anna", id, "START"));
        eventually(() -> assertThat(focusing("binh")).isTrue());
        rewind(7);
        ok(delete("binh", "/rooms/" + id + "/people/" + userId("binh")));
        assertThat(focused("binh")).isEqualTo(7);
        assertThat(ok(get("binh", "/study")).path("session").isNull()).isTrue();
    }

    @Test
    void anEmptyRoomStopsItsClock() {
        String id = together("anna");
        ok(press("anna", id, "START"));
        jdbc.update("UPDATE room.room SET last_active_at = now() - interval '1 hour'");
        timers.stopForgotten(Instant.now());
        assertThat(ok(get("anna", clock(id))).path("status").asString()).isEqualTo("IDLE");
    }

    @Test
    void studyingAloneWorksTheSameWithoutAConnection() {
        assertThat(ok(get("anna", "/study")).at("/timer/status").asString()).isEqualTo("IDLE");
        ok(put("anna", "/study/timer", LENGTHS.formatted("POMODORO", 40, true)));
        int version = ok(get("anna", "/study")).at("/timer/version").asInt();
        var started = ok(press("anna", "/study/timer", version, "START"));
        assertThat(started.at("/session/focusing").asBoolean()).isTrue();
        assertThat(started.at("/session/roomId").isNull()).isTrue();
        rewind(12);
        focus.sweep(in(30));
        timers.stopForgotten(in(30));
        version = started.at("/timer/version").asInt();
        ok(press("anna", "/study/timer", version, "RESET"));
        assertThat(focused("anna")).isEqualTo(12);
        refused(press("anna", "/study/timer", version, "START"), 409, "TIMER_MOVED");
    }

    @Test
    void startingAloneLeavesTheRoomsClockToTheOthers() {
        String id = together("anna");
        visit("anna", id);
        ok(press("anna", id, "START"));
        eventually(() -> assertThat(focusing("anna")).isTrue());
        rewind(10);
        var alone = ok(press("anna", "/study/timer", 0, "START"));
        assertThat(alone.at("/session/roomId").isNull()).isTrue();
        rewind(5);
        assertThat(ok(get("anna", clock(id))).path("status").asString()).isEqualTo("RUNNING");
        ok(press("anna", "/study/timer", alone.at("/timer/version").asInt(), "RESET"));
        assertThat(focused("anna")).isEqualTo(15);
    }

    @Test
    void todayIsTheLearnersOwnDay() {
        var early = zoneAt(1);
        var midnight = LocalDate.now(early).atStartOfDay(early).toInstant();
        ok(press("anna", "/study/timer", 0, "START"));
        jdbc.update(
                "UPDATE room.study_interval SET started_at = ?::timestamptz, ended_at = ?::timestamptz",
                midnight.minusSeconds(600).toString(),
                midnight.plusSeconds(1).toString());
        livesIn("anna", early.getId());
        assertThat(ok(get("anna", "/study")).path("todaySeconds").asLong()).isEqualTo(1);
        livesIn("anna", zoneAt(13).getId());
        assertThat(ok(get("anna", "/study")).path("todaySeconds").asLong()).isEqualTo(601);
    }

    /** Where it is this hour of the day right now, so the test means the same at any time. */
    private static ZoneId zoneAt(int hour) {
        int ahead =
                Math.floorMod(hour - Instant.now().atZone(ZoneOffset.UTC).getHour() + 12, 24) - 12;
        // These names count west of Greenwich as positive.
        return ZoneId.of("Etc/GMT" + (ahead > 0 ? "-" : "+") + Math.abs(ahead));
    }

    @Test
    void finishedFocusIsToldOnceItIsFinal() {
        try (var events = new CommittedEvents<>(context, FocusFinishedEvent.class)) {
            ok(press("anna", "/study/timer", 0, "START"));
            rewind(10);
            ok(press("anna", "/study/timer", 1, "PAUSE"));
            focus.sweep(Instant.now());
            assertThat(events.all()).isEmpty();
            focus.sweep(in(6));
            focus.sweep(in(7));
            assertThat(events.all()).hasSize(1);
            var told = events.all().getFirst();
            assertThat(told.userId()).hasToString(userId("anna"));
            assertThat(Duration.between(told.startedAt(), told.endedAt()).toMinutes())
                    .isEqualTo(10);
        }
    }
}
