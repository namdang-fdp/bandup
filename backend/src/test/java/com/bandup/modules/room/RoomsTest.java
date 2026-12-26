package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.CommittedEvents;
import com.bandup.modules.room.event.RoomInvitedEvent;
import com.bandup.modules.room.service.RoomService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;

/** Who finds a room, gets in, runs it and has to go. */
class RoomsTest extends RoomTestBase {
    @Autowired RoomService rooms;

    private String code(String member, String roomId) {
        return ok(get(member, "/rooms/" + roomId)).path("code").asString();
    }

    private List<String> discover(String user, String q) {
        return each(ok(get(user, "/rooms?view=DISCOVER&q=" + q)), "name");
    }

    private List<String> people(String user, String roomId) {
        return each(ok(get(user, "/rooms/" + roomId + "/people")), "displayName");
    }

    private Reply kick(String actor, String roomId, String user, boolean ban) {
        return delete(actor, "/rooms/" + roomId + "/people/" + userId(user) + "?ban=" + ban);
    }

    /** As if nobody had come for a while. */
    private void away(String user, Duration time) {
        jdbc.update(
                "UPDATE room.room_member SET last_seen_at = now() - make_interval(secs => ?) WHERE user_id = ?::uuid",
                time.toSeconds(),
                userId(user));
    }

    @Test
    void theHostOpensChangesAndClosesARoom() {
        var room = ok(post("an", "/rooms", room("  IELTS  buổi tối ", "PRIVATE", 4)));
        String path = "/rooms/" + room.path("id").asString();
        assertThat(room.path("name").asString()).isEqualTo("IELTS  buổi tối");
        assertThat(room.path("host").asBoolean()).isTrue();
        assertThat(room.path("code").asString()).matches("[A-HJKMNP-Z2-9]{8}");
        assertThat(ok(get("an", path))).isEqualTo(room);

        var changed = ok(put("an", path, room("Sáng", "PUBLIC", 2)));
        assertThat(changed.path("privacy").asString()).isEqualTo("PUBLIC");
        assertThat(each(ok(get("an", "/rooms?view=MINE")), "name")).containsExactly("Sáng");

        ok(delete("an", path));
        refused(get("an", path), 404, "NOT_FOUND");
        assertThat(ok(get("an", "/rooms?view=MINE"))).isEmpty();
        refused(enter("binh", room.path("id").asString(), null), 404, "NOT_FOUND");
    }

    @Test
    void refusesInvalidRooms() {
        for (String json :
                List.of(
                        room("", "PUBLIC", 4),
                        room("x".repeat(61), "PUBLIC", 4),
                        room("Phòng", "SECRET", 4),
                        room("Phòng", "PUBLIC", 1),
                        room("Phòng", "PUBLIC", 51)))
            refused(post("an", "/rooms", json), 400, "INVALID_REQUEST");
        refused(post("an", "/rooms/not-a-room/join", "{}"), 400, "INVALID_REQUEST");
    }

    @Test
    void outsidersSeeNothingOfARoomAndCannotRunIt() {
        String id = open("an", "PRIVATE", 4);
        String path = "/rooms/" + id;
        for (Reply reply :
                List.of(
                        get("binh", path),
                        get("binh", path + "/people"),
                        get("binh", path + "/bans"),
                        get("binh", path + "/invites"),
                        put("binh", path, room("Của tôi", "PUBLIC", 4)),
                        put("binh", path + "/code", null),
                        put("binh", path + "/host", "{\"userId\":\"" + userId("binh") + "\"}"),
                        put("binh", path + "/invites/" + userId("chi"), null),
                        kick("binh", id, "an", true),
                        delete("binh", path))) refused(reply, 404, "NOT_FOUND");
        refused(enter("binh", id, null), 404, "NOT_FOUND");
        refused(enter("binh", id, "ABCDEFGH"), 404, "NOT_FOUND");
        assertThat(get(null, path).status()).isEqualTo(401);
    }

    @Test
    void guestsCannotDoWhatOnlyTheHostMay() {
        String id = together("an", "binh", "chi");
        String path = "/rooms/" + id;
        for (Reply reply :
                List.of(
                        put("binh", path, room("Của tôi", "PUBLIC", 4)),
                        put("binh", path + "/code", null),
                        put("binh", path + "/host", "{\"userId\":\"" + userId("binh") + "\"}"),
                        get("binh", path + "/bans"),
                        kick("binh", id, "chi", false),
                        delete("binh", path))) refused(reply, 403, "NOT_HOST");
        assertThat(people("an", id)).containsExactlyInAnyOrder("an", "binh", "chi");
    }

    @Test
    void theCodeOpensAPrivateRoomUntilItIsChanged() {
        String id = open("an", "PRIVATE", 4);
        String code = code("an", id);
        String typed = code.substring(0, 4).toLowerCase() + "-" + code.substring(4);
        var card = ok(get("binh", "/rooms/codes/" + typed));
        assertThat(card.path("id").asString()).isEqualTo(id);
        assertThat(card.path("hostName").asString()).isEqualTo("an");
        assertThat(card.has("code")).isFalse();
        assertThat(card.path("joined").asBoolean()).isFalse();
        ok(enter("binh", id, typed));
        assertThat(ok(enter("binh", id, null)).path("id").asString()).as("again").isEqualTo(id);

        ok(put("an", "/rooms/" + id + "/code", null));
        refused(get("chi", "/rooms/codes/" + code), 404, "NOT_FOUND");
        refused(enter("chi", id, code), 404, "NOT_FOUND");
        assertThat(discover("chi", "")).as("private").isEmpty();
    }

    @Test
    void friendsOnlyMeansFriendsOfTheHost() {
        befriend("an", "binh");
        String id = open("an", "FRIENDS", 4);
        assertThat(discover("binh", "")).containsExactly("an's room");
        assertThat(discover("chi", "")).isEmpty();
        refused(enter("chi", id, null), 404, "NOT_FOUND");
        refused(enter("chi", id, code("an", id)), 403, "ROOM_FRIENDS_ONLY");
        ok(enter("binh", id, null));

        // Every member may bring a friend of their own.
        refused(
                put("binh", "/rooms/" + id + "/invites/" + userId("chi"), null),
                409,
                "NOT_A_FRIEND");
        befriend("binh", "chi");
        try (var sent = new CommittedEvents<>(context, RoomInvitedEvent.class)) {
            ok(put("binh", "/rooms/" + id + "/invites/" + userId("chi"), null));
            assertThat(sent.all())
                    .singleElement()
                    .satisfies(event -> {
                        assertThat(event.userId()).hasToString(userId("chi"));
                        assertThat(event.inviterName()).isEqualTo("binh");
                    });
        }
        assertThat(each(ok(get("chi", "/rooms?view=INVITED")), "name"))
                .containsExactly("an's room");
        assertThat(each(ok(get("an", "/rooms/" + id + "/invites")), "displayName"))
                .containsExactly("chi");
        ok(enter("chi", id, null));
        assertThat(ok(get("chi", "/rooms?view=INVITED"))).isEmpty();
    }

    @Test
    void anInvitationCanBeDeclinedTakenBackOrRunOut() {
        befriend("an", "binh");
        String id = open("an", "PRIVATE", 4);
        String invite = "/rooms/" + id + "/invites/" + userId("binh");
        ok(put("an", invite, null));
        refused(delete("chi", invite), 404, "NOT_FOUND");
        ok(delete("binh", invite));
        refused(enter("binh", id, null), 404, "NOT_FOUND");
        ok(put("an", invite, null));
        ok(delete("an", invite));
        refused(enter("binh", id, null), 404, "NOT_FOUND");
        ok(put("an", invite, null));
        jdbc.update("UPDATE room.room_invite SET expires_at = now() - interval '1 second'");
        refused(enter("binh", id, null), 404, "NOT_FOUND");
    }

    @Test
    void searchTreatsWildcardsAsTextAndSkipsOwnRooms() {
        ok(post("an", "/rooms", room("100% tập trung", "PUBLIC", 4)));
        ok(post("an", "/rooms", room("Từ vựng", "PUBLIC", 4)));
        assertThat(discover("binh", "%25")).containsExactly("100% tập trung");
        assertThat(discover("binh", "T%E1%BB%AA")).containsExactly("Từ vựng");
        assertThat(discover("binh", "_")).isEmpty();
        assertThat(discover("an", "")).isEmpty();
        assertThat(get("binh", "/rooms?view=DISCOVER&page=0").body().at("/meta/total").asInt())
                .isEqualTo(2);
    }

    @Test
    void whoIsShownTheDoorMayComeBackUnlessKeptOut() {
        String id = together("an", "binh");
        ok(kick("an", id, "binh", false));
        refused(get("binh", "/rooms/" + id), 404, "NOT_FOUND");
        ok(enter("binh", id, null));
        ok(kick("an", id, "binh", true));
        refused(enter("binh", id, null), 403, "ROOM_BANNED");
        assertThat(discover("binh", "")).isEmpty();
        assertThat(each(ok(get("an", "/rooms/" + id + "/bans")), "displayName"))
                .containsExactly("binh");

        befriend("an", "binh");
        refused(put("an", "/rooms/" + id + "/invites/" + userId("binh"), null), 403, "ROOM_BANNED");
        ok(delete("an", "/rooms/" + id + "/bans/" + userId("binh")));
        ok(enter("binh", id, null));
        refused(kick("an", id, "nobody", true), 404, "NOT_FOUND");
    }

    @Test
    void aLeavingHostIsFollowedAndTheLastOneClosesTheRoom() {
        String id = together("an", "binh", "chi");
        ok(put("an", "/rooms/" + id + "/host", "{\"userId\":\"" + userId("chi") + "\"}"));
        assertThat(ok(get("chi", "/rooms/" + id)).path("host").asBoolean()).isTrue();
        refused(delete("an", "/rooms/" + id), 403, "NOT_HOST");

        ok(kick("chi", id, "chi", false));
        assertThat(ok(get("an", "/rooms/" + id)).path("host").asBoolean()).as("oldest").isTrue();
        ok(kick("an", id, "an", false));
        assertThat(ok(get("binh", "/rooms/" + id)).path("host").asBoolean()).isTrue();
        ok(kick("binh", id, "binh", false));
        assertThat(jdbc.queryForObject("SELECT status FROM room.room", String.class))
                .isEqualTo("CLOSED");
    }

    @Test
    void aBlockWorksBothWaysAndHidesTheRoom() {
        String id = together("an", "binh", "chi");
        String other = open("binh", "PUBLIC", 4);
        block("binh", "an");
        eventually(() -> refused(get("binh", "/rooms/" + id), 404, "NOT_FOUND"));
        refused(enter("binh", id, null), 404, "NOT_FOUND");
        refused(get("binh", "/rooms/codes/" + code("an", id)), 404, "NOT_FOUND");
        assertThat(discover("binh", "")).isEmpty();
        assertThat(discover("an", "")).isEmpty();
        refused(enter("an", other, null), 404, "NOT_FOUND");
        assertThat(people("an", id)).containsExactlyInAnyOrder("an", "chi");
    }

    @Test
    void twoGuestsWithABlockStayButDoNotSeeEachOther() {
        String id = together("an", "binh", "chi");
        block("binh", "chi");
        assertThat(people("binh", id)).containsExactlyInAnyOrder("an", "binh");
        assertThat(people("chi", id)).containsExactlyInAnyOrder("an", "chi");
        assertThat(people("an", id)).containsExactlyInAnyOrder("an", "binh", "chi");
    }

    @Test
    void onlyOneOfManyGetsTheLastSeat() throws Exception {
        String id = open("an", "PUBLIC", 3);
        ok(enter("binh", id, null));
        List<String> crowd = new ArrayList<>();
        for (int i = 0; i < 20; i++) crowd.add("guest" + i);
        crowd.forEach(this::userId);
        List<Callable<Integer>> calls = new ArrayList<>();
        for (String user : crowd) calls.add(() -> enter(user, id, null).status());
        var statuses = atOnce(calls);
        assertThat(Collections.frequency(statuses, 200)).isEqualTo(1);
        assertThat(Collections.frequency(statuses, 409)).isEqualTo(19);
        assertThat(people("an", id)).hasSize(3);
    }

    @Test
    void enteringTwiceAtOnceTakesOneSeat() throws Exception {
        String id = open("an", "PUBLIC", 5);
        userId("binh");
        List<Callable<Integer>> calls =
                Collections.nCopies(8, () -> enter("binh", id, null).status());
        assertThat(atOnce(calls)).containsOnly(200);
        assertThat(people("an", id)).containsExactlyInAnyOrder("an", "binh");
    }

    @Test
    void aFullPublicRoomGivesAwayTheSeatOfWhoeverStayedAwayLongest() {
        String id = open("an", "PUBLIC", 3);
        ok(enter("binh", id, null));
        ok(enter("chi", id, null));
        refused(enter("dung", id, null), 409, "ROOM_FULL");
        away("an", Duration.ofDays(9));
        away("binh", Duration.ofHours(25));
        away("chi", Duration.ofHours(30));
        ok(enter("dung", id, null));
        assertThat(people("an", id))
                .as("never the host")
                .containsExactlyInAnyOrder("an", "binh", "dung");

        // Nobody loses a seat in a room among friends.
        ok(put("an", "/rooms/" + id, room("Riêng", "PRIVATE", 3)));
        refused(enter("chi", id, code("an", id)), 409, "ROOM_FULL");
    }

    @Test
    void fewerSeatsThanPeopleIsRefused() {
        String id = together("an", "binh", "chi");
        refused(put("an", "/rooms/" + id, room("Nhỏ", "PUBLIC", 2)), 409, "TOO_FEW_SEATS");
    }

    @Test
    void nobodyRunsMoreThanFiveRooms() {
        // Straight into the table: creating has a stricter limit per minute.
        for (int i = 0; i < 5; i++)
            jdbc.update(
                    "INSERT INTO room.room (id, code, name, privacy, host_id, max_members, status, last_active_at, created_at, updated_at)"
                            + " VALUES (gen_random_uuid(), ?, 'x', 'PUBLIC', ?::uuid, 4, 'OPEN', now(), now(), now())",
                    "CODE" + i,
                    userId("em"));
        refused(post("em", "/rooms", room("Sáu", "PUBLIC", 4)), 409, "TOO_MANY_ROOMS");
    }

    @Test
    void aRoomNobodyVisitsForTwoMonthsCloses() {
        String old = open("an", "PUBLIC", 4);
        String kept = open("binh", "PUBLIC", 4);
        jdbc.update(
                "UPDATE room.room SET last_active_at = now() - interval '61 days' WHERE id = ?::uuid",
                old);
        rooms.keep(Instant.now());
        refused(get("an", "/rooms/" + old), 404, "NOT_FOUND");
        ok(get("binh", "/rooms/" + kept));
    }

    @Test
    void picturesAndHandlesFollowThePublicPage() {
        String id = together("an", "binh");
        jdbc.update(
                "UPDATE identity.app_user SET handle = 'binh-page', visible = true WHERE auth_user_id = 'binh'");
        jdbc.update(
                "UPDATE identity.app_user SET handle = 'an-page', visible = false WHERE auth_user_id = 'an'");
        assertThat(each(ok(get("binh", "/rooms/" + id + "/people")), "handle"))
                .containsExactlyInAnyOrder("binh-page", "");
    }
}
