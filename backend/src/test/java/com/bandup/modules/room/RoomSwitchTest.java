package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.room.enumType.CallMode;
import com.bandup.modules.room.service.CallBudgetService;
import com.bandup.modules.room.service.CallExitService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;

/** The application started with rooms and calls on; everything here changes while it runs. */
class RoomSwitchTest extends RoomTestBase {
    @Autowired CallBudgetService budget;
    @Autowired CallExitService exits;

    @BeforeEach
    @AfterEach
    void everybody() {
        level("ROOMS", "EVERYONE");
        level("CALLS", "EVERYONE");
        jdbc.update("DELETE FROM control.feature_person");
        cap("CALL_VIDEO_GB", 900);
        cap("CALL_AUDIO_GB", 980);
    }

    private void level(String feature, String level) {
        jdbc.update("UPDATE control.feature SET level = ? WHERE code = ?", level, feature);
    }

    private void cap(String setting, int amount) {
        jdbc.update("UPDATE control.setting SET amount = ? WHERE code = ?", amount, setting);
    }

    private void choose(String feature, String user) {
        jdbc.update(
                "INSERT INTO control.feature_person (id, feature_code, user_id, created_by, created_at, updated_at)"
                        + " VALUES (gen_random_uuid(), ?, ?::uuid, gen_random_uuid(), now(), now())",
                feature,
                userId(user));
    }

    @Test
    void roomsOpenForTheChosenOnly() {
        level("ROOMS", "CHOSEN");
        choose("ROOMS", "an");
        ok(get("an", "/rooms/features"));
        assertThat(get("an", "/rooms?view=MINE").status()).isEqualTo(200);
        refused(get("binh", "/rooms?view=MINE"), 403, "FORBIDDEN");
        assertThat(get(null, "/rooms?view=MINE").status()).isEqualTo(401);
        level("ROOMS", "OFF");
        refused(get("an", "/rooms?view=MINE"), 403, "FORBIDDEN");
        level("ROOMS", "EVERYONE");
        assertThat(get("binh", "/rooms?view=MINE").status()).isEqualTo(200);
    }

    @Test
    void theSocketOpensWithoutRoomsButHearsNoneOfThem() {
        String room = together("an", "binh");
        var inside = visit("an", room);
        level("ROOMS", "OFF");
        assertThat(inside.await("removed").path("reason").asString()).isEqualTo("REFUSED");
        var later = connect("binh").join("room:" + room);
        later.await("refused");
        assertThat(later.isOpen()).isTrue();

        ok(delete("binh", "/rooms/connections"));
        assertThat(later.awaitClose()).as("signed out").isEqualTo(4401);
        assertThat(inside.isOpen()).isTrue();
        assertThat(delete(null, "/rooms/connections").status()).isEqualTo(401);
    }

    @Test
    void whoeverMayNoLongerCallIsOutAtTheNextSweep() {
        String room = together("an", "binh");
        ok(post("an", "/rooms/" + room + "/call/seats", null));
        ok(post("binh", "/rooms/" + room + "/call/seats", null));
        level("CALLS", "CHOSEN");
        choose("CALLS", "an");
        exits.leaveClosed();
        assertThat(seats()).isEqualTo(1);
        refused(post("binh", "/rooms/" + room + "/call/seats", null), 403, "FORBIDDEN");
        level("CALLS", "OFF");
        exits.leaveClosed();
        assertThat(seats()).isZero();
    }

    private int seats() {
        return jdbc.queryForObject(
                "SELECT count(*) FROM room.call_seat WHERE left_at IS NULL", Integer.class);
    }

    @Test
    void newCapsHoldAtOnce() {
        jdbc.update(
                "INSERT INTO room.call_usage (hour, kind, bytes) VALUES (date_trunc('hour', now()), 'VIDEO', ?)",
                100_000_000_000L);
        assertThat(budget.mode(Instant.now())).isEqualTo(CallMode.FULL);
        cap("CALL_VIDEO_GB", 100);
        assertThat(budget.mode(Instant.now())).isEqualTo(CallMode.AUDIO_ONLY);
        cap("CALL_AUDIO_GB", 100);
        assertThat(budget.mode(Instant.now())).isEqualTo(CallMode.OFF);
        cap("CALL_AUDIO_GB", 101);
        assertThat(budget.mode(Instant.now())).isEqualTo(CallMode.AUDIO_ONLY);
    }
}
