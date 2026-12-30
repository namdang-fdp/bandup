package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.SocketClient;
import com.bandup.modules.room.service.AlleyService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.stream.IntStream;

/** Which alley somebody gets, how long they are in it, and what study rooms see of it. */
class AlleyTest extends AlleyTestBase {
    @Autowired AlleyService alleys;

    private void age(String alley, int seconds) {
        jdbc.update(
                "UPDATE room.room_member SET last_seen_at = last_seen_at - make_interval(secs => ?)"
                        + " WHERE room_id = ?::uuid",
                seconds,
                alley);
        jdbc.update(
                "UPDATE room.room SET last_active_at = last_active_at - make_interval(secs => ?)"
                        + " WHERE id = ?::uuid",
                seconds,
                alley);
    }

    private String status(String alley) {
        return jdbc.queryForObject(
                "SELECT status FROM room.room WHERE id = ?::uuid", String.class, alley);
    }

    @Test
    void everybodyMeetsInOneAlley() {
        var first = ok(post("an", "/alleys/enter", null));
        assertThat(first.path("limit").asInt()).isEqualTo(12);
        assertThat(first.path("calls").asBoolean()).isTrue();
        assertThat(stroll("binh")).isEqualTo(first.path("id").asString());
        assertThat(stroll("an")).as("again").isEqualTo(first.path("id").asString());
        assertThat(inside(stroll("an"))).isEqualTo(2);
    }

    @Test
    void aFriendGoesBeforeACrowdAndABlockKeepsApart() {
        String crowded = stroll("an");
        stroll("binh");
        block("chi", "an");
        String quiet = stroll("chi");
        assertThat(quiet).isNotEqualTo(crowded);
        befriend("dung", "chi");
        assertThat(stroll("dung")).isEqualTo(quiet);
        assertThat(stroll("em")).isIn(crowded, quiet);
    }

    @Test
    void whoBlocksSomebodyInTheirAlleyGetsAnotherOneNextTime() {
        String shared = stroll("an");
        assertThat(stroll("binh")).isEqualTo(shared);
        block("binh", "an");
        assertThat(stroll("binh")).isNotEqualTo(shared);
        assertThat(inside(shared)).isEqualTo(1);
    }

    @Test
    void twentyAtOnceNeverOverfillOne() throws Exception {
        // Accounts first, so that only entering is in a race.
        var names = IntStream.range(0, 20).mapToObj(i -> "guest" + i).toList();
        names.forEach(this::userId);
        var got =
                atOnce(names.stream().map(name -> (Callable<String>) () -> stroll(name)).toList());
        assertThat(got).doesNotContainNull().hasSize(20);
        var sizes =
                jdbc.queryForList(
                        "SELECT count(*) FROM room.room_member WHERE left_at IS NULL"
                                + " GROUP BY room_id ORDER BY 1 DESC",
                        Integer.class);
        assertThat(sizes).containsExactly(12, 8);
    }

    @Test
    void theNewestPageHasTheLearner() {
        var old = page("an");
        var fresh = page("an.tab");
        assertThat(fresh.alley()).isEqualTo(old.alley());
        old.socket()
                .await("alley-visit", f -> f.at("/data/visitId").asString().equals(fresh.visit()));
        ok(delete("an", "/alleys/" + old.alley() + "/visits/" + old.visit()));
        assertThat(inside(old.alley())).as("an old page takes nobody away").isEqualTo(1);
        ok(delete("an", "/alleys/" + old.alley() + "/visits/" + fresh.visit()));
        assertThat(inside(old.alley())).isZero();
        assertThat(fresh.socket().await("removed").path("reason").asString()).isEqualTo("LEFT");
        ok(delete("an", "/alleys/" + old.alley() + "/visits/" + fresh.visit()));
    }

    @Test
    void aLostConnectionIsForgivenForAWhile() {
        var page = page("an");
        page.socket().drop();
        assertThat(inside(page.alley())).isEqualTo(1);
        eventually(() -> assertThat(inside(page.alley())).isZero());

        var again = page("an");
        again.socket().drop();
        connect("an").join("alley:" + again.alley()).await("joined");
        SocketClient.pause(GRACE.toMillis() + 1500);
        assertThat(inside(again.alley())).as("came back in time").isEqualTo(1);
    }

    @Test
    void staysWithoutAPageAndEmptyAlleysEnd() {
        var page = page("an");
        stroll("binh");
        age(page.alley(), 90);
        alleys.sweep(Instant.now());
        assertThat(inside(page.alley())).as("only the one with a page").isEqualTo(1);

        ok(delete("an", "/alleys/" + page.alley() + "/visits/" + page.visit()));
        age(page.alley(), 9 * 60);
        alleys.sweep(Instant.now());
        assertThat(status(page.alley())).isEqualTo("OPEN");
        age(page.alley(), 2 * 60);
        alleys.sweep(Instant.now());
        assertThat(status(page.alley())).isEqualTo("CLOSED");
        assertThat(stroll("an")).isNotEqualTo(page.alley());
    }

    @Test
    void oldStaysAreForgottenButNotThoseInStudyRooms() {
        String room = together("an", "binh");
        ok(delete("binh", "/rooms/" + room + "/people/" + userId("binh")));
        var page = page("binh");
        ok(delete("binh", "/alleys/" + page.alley() + "/visits/" + page.visit()));
        jdbc.update("UPDATE room.room_member SET left_at = left_at - interval '8 days'");
        alleys.keep(Instant.now());
        assertThat(
                        jdbc.queryForList(
                                "SELECT room_id::text FROM room.room_member WHERE left_at IS NOT NULL",
                                String.class))
                .containsExactly(room);
    }

    @Test
    void onlyForThoseItIsOpenTo() {
        assertThat(ok(get("an", "/rooms/features")).path("alley").asBoolean()).isTrue();
        var page = page("an");
        level("ALLEY", "OFF");
        assertThat(ok(get("an", "/rooms/features")).path("alley").asBoolean()).isFalse();
        refused(post("an", "/alleys/enter", null), 403, "FORBIDDEN");
        assertThat(page.socket().await("removed").path("reason").asString()).isEqualTo("REFUSED");
        assertThat(get("an", "/rooms/" + page.alley() + "/messages").status()).isEqualTo(404);
        level("ALLEY", "EVERYONE");
        level("ROOMS", "OFF");
        refused(post("an", "/alleys/enter", null), 403, "FORBIDDEN");
        assertThat(post(null, "/alleys/enter", null).status()).isEqualTo(401);
    }

    @Test
    void nobodyListensToAnAlleyTheyAreNotIn() {
        var page = page("an");
        connect("binh").join("alley:" + page.alley()).await("refused");
        connect("an").join("room:" + page.alley()).await("refused");
    }

    @Test
    void studyRoomsDoNotKnowTheAlley() {
        var page = page("an");
        String alley = page.alley();
        for (String view : List.of("MINE", "INVITED", "DISCOVER"))
            for (String user : List.of("an", "binh"))
                assertThat(ok(get(user, "/rooms?view=" + view))).as(view).isEmpty();
        String code =
                jdbc.queryForObject(
                        "SELECT code FROM room.room WHERE id = ?::uuid", String.class, alley);
        refused(get("binh", "/rooms/codes/" + code), 404, "NOT_FOUND");
        refused(enter("binh", alley, code), 404, "NOT_FOUND");
        for (String path :
                List.of("", "/people", "/timer", "/tasks", "/plans", "/invites", "/ranking"))
            assertThat(get("an", "/rooms/" + alley + path).status()).as(path).isEqualTo(404);
        for (String path : List.of("", "/bans"))
            assertThat(delete("an", "/rooms/" + alley + path).status()).as(path).isIn(404, 405);
        refused(put("an", "/rooms/" + alley, room("Mine", "PUBLIC", 5)), 404, "NOT_FOUND");
        refused(
                put("an", "/rooms/" + alley + "/invites/" + userId("binh"), null),
                404,
                "NOT_FOUND");
        assertThat(ok(get("an", "/study")).path("session").isNull()).isTrue();
    }

    @Test
    void theAlleyTakesNoneOfTheRoomsALearnerMayHave() {
        stroll("an");
        jdbc.update(
                "WITH others AS (INSERT INTO room.room (id, kind, code, name, privacy, host_id,"
                        + " max_members, status, last_active_at, created_at, updated_at)"
                        + " SELECT gen_random_uuid(), 'STUDY', 'CODE' || n, 'Room', 'PUBLIC',"
                        + " gen_random_uuid(), 8, 'OPEN', now(), now(), now()"
                        + " FROM generate_series(1, 29) n RETURNING id)"
                        + " INSERT INTO room.room_member (id, room_id, user_id, role, joined_at,"
                        + " last_seen_at) SELECT gen_random_uuid(), id, ?::uuid, 'GUEST', now(),"
                        + " now() FROM others",
                userId("an"));
        // 29 of 30; with the alley it would be the last one.
        String other = open("binh", "PUBLIC", 4);
        assertThat(enter("an", other, null).status()).isEqualTo(200);
    }
}
