package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.room.service.MessageService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Chat and gestures in the alley, and what happens to people others report. */
class AlleySafetyTest extends AlleyTestBase {
    @Autowired MessageService messages;

    @BeforeEach
    void quiet() {
        jdbc.update("DELETE FROM room.call_lock");
    }

    private Reply trySay(String user, String alley, String text) {
        return post(
                user,
                "/rooms/" + alley + "/messages",
                "{\"clientId\":\"%s\",\"content\":\"%s\"}".formatted(UUID.randomUUID(), text));
    }

    private String say(String user, String alley, String text) {
        return ok(trySay(user, alley, text)).path("id").asString();
    }

    private List<String> read(String user, String alley) {
        return ok(get(user, "/rooms/" + alley + "/messages"))
                .valueStream()
                .map(message -> message.path("content").asString())
                .toList();
    }

    private void report(String user, String alley, String about) {
        ok(
                post(
                        user,
                        "/rooms/" + alley + "/reports",
                        "{\"userId\":\"%s\",\"reason\":\"HARASSMENT\"}".formatted(userId(about))));
    }

    private void reportWords(String user, String alley, String messageId) {
        ok(
                post(
                        user,
                        "/rooms/" + alley + "/reports",
                        "{\"messageId\":\"%s\",\"reason\":\"SPAM\"}".formatted(messageId)));
    }

    private void wave(Page page, String gesture) {
        page.socket()
                .send(
                        "{\"type\":\"gesture\",\"topic\":\"alley:%s\",\"visitId\":\"%s\",\"gesture\":\"%s\"}"
                                .formatted(page.alley(), page.visit(), gesture));
    }

    private void admin(String user) {
        userId(user);
        jdbc.update(
                "INSERT INTO identity.user_role (user_id, role_id, granted_at)"
                        + " SELECT u.id, r.id, now() FROM identity.app_user u, identity.role r"
                        + " WHERE u.auth_user_id = ? AND r.code = 'ADMIN'",
                user);
    }

    private JsonNode openReports() {
        return ok(get("boss", "/admin/rooms/reports"));
    }

    private void handleAll(String status) {
        openReports()
                .forEach(report ->
                        ok(
                                put(
                                        "boss",
                                        "/admin/rooms/reports/" + report.path("id").asString(),
                                        "{\"status\":\"" + status + "\"}")));
    }

    @Test
    void wordsReachEverybodyInTheAlleyAndAreShort() {
        var an = page("an");
        var binh = page("binh");
        say("an", an.alley(), "Chào mọi người");
        var frame = binh.socket().await("message");
        assertThat(frame.at("/data/content").asString()).isEqualTo("Chào mọi người");
        assertThat(frame.at("/data/userId").asString()).isEqualTo(userId("an"));
        String id = say("an", an.alley(), "a".repeat(200));
        refused(trySay("an", an.alley(), "a".repeat(201)), 400, "INVALID_REQUEST");
        refused(
                put(
                        "an",
                        "/rooms/" + an.alley() + "/messages/" + id,
                        "{\"content\":\"" + "a".repeat(201) + "\"}"),
                400,
                "INVALID_REQUEST");
        // A study room still takes long ones.
        say("an", open("an", "PRIVATE", 5), "a".repeat(201));
        refused(trySay("cuong", an.alley(), "Từ ngoài"), 404, "NOT_FOUND");
    }

    @Test
    void whatWasSaidWhileSomebodyWasAwayIsNotForThem() {
        var an = page("an");
        var binh = page("binh");
        say("an", an.alley(), "Lúc Bình ở đây");
        assertThat(read("binh", an.alley())).containsExactly("Lúc Bình ở đây");
        ok(delete("binh", "/alleys/" + an.alley() + "/visits/" + binh.visit()));
        say("an", an.alley(), "Lúc Bình đi rồi");
        assertThat(page("binh").alley()).isEqualTo(an.alley());
        assertThat(read("binh", an.alley())).isEmpty();
        assertThat(read("an", an.alley())).hasSize(2);
    }

    @Test
    void wordsOfTheAlleyAreKeptForAWeekAndThoseOfRoomsForNinetyDays() {
        String alley = page("an").alley();
        String room = open("an", "PRIVATE", 5);
        say("an", alley, "Trong hẻm");
        say("an", room, "Trong phòng");
        for (int day : new int[] {6, 8, 91}) {
            jdbc.update("UPDATE room.room_member SET joined_at = now() - interval '100 days'");
            jdbc.update(
                    "UPDATE room.room_message SET created_at = now() - make_interval(days => ?)",
                    day);
            messages.deleteOld(Instant.now());
            assertThat(read("an", alley)).as("alley, day " + day).hasSize(day < 7 ? 1 : 0);
            assertThat(read("an", room)).as("room, day " + day).hasSize(day < 90 ? 1 : 0);
        }
    }

    @Test
    void aGestureIsSeenByTheOthersButNotTwiceInASecond() {
        var an = page("an").look().walk(0, -2);
        var binh = page("binh").look();
        binh.sees(userId("an"), 0);
        wave(an, "JUMP");
        wave(an, "HEART");
        wave(an, "LAUGH");
        var seen = binh.socket().await("gesture");
        assertThat(seen.at("/data/id").asString()).isEqualTo(userId("an"));
        assertThat(seen.at("/data/gesture").asString()).isEqualTo("HEART");
        eventually(() -> {
            wave(an, "CLAP");
            assertThat(binh.socket().frames("gesture").getLast().at("/data/gesture").asString())
                    .isEqualTo("CLAP");
        });
        assertThat(binh.socket().frames("gesture"))
                .noneMatch(frame -> frame.at("/data/gesture").asString().equals("LAUGH"));
    }

    @Test
    void aBlockKeepsWordsAndGesturesFromBoth() {
        var an = page("an").look().walk(0, -2);
        var binh = page("binh").look().walk(1, -2);
        var cuong = page("cuong").look();
        cuong.sees(userId("an"), 0);
        cuong.sees(userId("binh"), 1);
        say("an", an.alley(), "Trước đó");
        block("binh", "an");
        an.loses(userId("binh"));
        binh.loses(userId("an"));
        say("an", an.alley(), "Từ An");
        say("binh", an.alley(), "Từ Bình");
        wave(an, "WAVE");
        cuong.socket().await("gesture");
        cuong.socket().await("message", f -> f.at("/data/content").asString().equals("Từ Bình"));
        assertThat(binh.socket().frames("gesture")).isEmpty();
        assertThat(binh.socket().frames("message"))
                .noneMatch(f -> f.at("/data/content").asString().equals("Từ An"));
        assertThat(an.socket().frames("message"))
                .noneMatch(f -> f.at("/data/content").asString().equals("Từ Bình"));
        assertThat(read("binh", an.alley())).containsExactly("Từ Bình");
        assertThat(read("an", an.alley())).containsExactly("Từ An", "Trước đó");
    }

    @Test
    void threePeopleSilenceSomebodyUntilAnAdministratorHasLooked() {
        admin("boss");
        var bad = page("xau");
        for (String user : List.of("an", "binh", "cuong")) page(user);
        String alley = bad.alley();
        String seat =
                ok(post("xau", "/rooms/" + alley + "/call/seats", null)).path("id").asString();
        String tracks = "/rooms/" + alley + "/call/seats/" + seat + "/tracks";
        String mic = "{\"sdp\":\"v=0\",\"tracks\":[{\"mid\":\"0\",\"source\":\"MIC\"}]}";
        ok(post("xau", tracks, mic));
        String words = say("xau", alley, "Lời khó nghe");
        report("an", alley, "xau");
        // The same person again, about something else.
        reportWords("an", alley, words);
        report("an", alley, "xau");
        report("binh", alley, "xau");
        say("xau", alley, "Vẫn nói được");
        assertThat(bad.socket().frames("alley-locked")).isEmpty();

        reportWords("cuong", alley, words);
        assertThat(bad.socket().await("alley-locked").at("/data/locked").asBoolean()).isTrue();
        refused(trySay("xau", alley, "Nữa"), 403, "ALLEY_LOCKED");
        refused(
                put("xau", "/rooms/" + alley + "/messages/" + words, "{\"content\":\"Khác\"}"),
                403,
                "ALLEY_LOCKED");
        refused(post("xau", tracks, mic), 403, "ALLEY_LOCKED");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM room.call_track WHERE seat_id = ?::uuid AND closed_at IS NULL",
                                Integer.class,
                                seat))
                .isZero();
        // They still hear the others, and a room is another place.
        ok(post("xau", "/rooms/" + alley + "/call/seats", null));
        assertThat(page("xau").answer().path("locked").asBoolean()).isTrue();
        String room = open("xau", "PRIVATE", 5);
        say("xau", room, "Trong phòng");
        ok(post("xau", "/rooms/" + room + "/call/seats", null));

        assertThat(openReports())
                .hasSize(4)
                .allMatch(report -> report.path("alley").asBoolean())
                .allMatch(report -> report.at("/person/alleyLocked").asBoolean())
                .noneMatch(report -> report.at("/person/callLocked").asBoolean());
        var lock = ok(get("boss", "/admin/rooms/call-locks")).get(0);
        assertThat(lock.path("automatic").asBoolean()).isTrue();
        assertThat(lock.path("lockedByName").isNull()).isTrue();

        handleAll("DISMISSED");
        bad.socket().await("alley-locked", f -> !f.at("/data/locked").asBoolean());
        say("xau", alley, "Lại nói được");
        // Handled ones do not count again.
        report("an", alley, "xau");
        say("xau", alley, "Vẫn nói được");
    }

    @Test
    void onlyPeopleWhoWereThereTogetherTodayCount() {
        var bad = page("xau");
        for (String user : List.of("an", "binh", "cuong")) page(user);
        String alley = bad.alley();
        report("an", alley, "xau");
        jdbc.update("UPDATE room.room_report SET created_at = now() - interval '25 hours'");
        report("binh", alley, "xau");
        report("cuong", alley, "xau");
        say("xau", alley, "Hôm qua không tính");

        ok(delete("xau", "/alleys/" + alley + "/visits/" + bad.visit()));
        assertThat(page("dung").alley()).isEqualTo(alley);
        report("dung", alley, "xau");
        assertThat(ok(get("dung", "/rooms/" + alley + "/messages"))).isEmpty();
        page("xau");
        say("xau", alley, "Dung đến sau khi Xấu đi");
    }

    @Test
    void anAdministratorCanTurnTheLockIntoTheirOwn() {
        admin("boss");
        var bad = page("xau");
        for (String user : List.of("an", "binh", "cuong")) {
            page(user);
            report(user, bad.alley(), "xau");
        }
        bad.socket().await("alley-locked");
        ok(put("boss", "/admin/rooms/call-locks/" + userId("xau"), null));
        var locks = ok(get("boss", "/admin/rooms/call-locks"));
        assertThat(locks).hasSize(1);
        assertThat(locks.get(0).path("automatic").asBoolean()).isFalse();
        refused(post("xau", "/rooms/" + bad.alley() + "/call/seats", null), 403, "CALL_LOCKED");
        // Handling the reports does not take the administrator's own lock back.
        handleAll("RESOLVED");
        assertThat(ok(get("boss", "/admin/rooms/call-locks"))).hasSize(1);
        ok(delete("boss", "/admin/rooms/call-locks/" + userId("xau")));
        ok(post("xau", "/rooms/" + bad.alley() + "/call/seats", null));
    }

    @Test
    void anAdministratorSeesTheAlleysAndShowsSomebodyOut() {
        admin("boss");
        var an = page("an");
        var binh = page("binh");
        var totals = ok(get("boss", "/admin/rooms/totals"));
        assertThat(totals.path("strolling").asInt()).isEqualTo(2);
        assertThat(totals.path("openAlleys").asInt()).isPositive();
        String path = "/admin/rooms/alleys/" + an.alley() + "/people/";
        refused(get("an", "/admin/rooms/alleys"), 403, "FORBIDDEN");
        refused(delete("an", path + userId("binh")), 403, "FORBIDDEN");
        assertThat(
                        alley(an.alley())
                                .path("people")
                                .valueStream()
                                .map(one -> one.path("displayName").asString()))
                .containsExactly("an", "binh");

        ok(delete("boss", path + userId("binh")));
        assertThat(binh.socket().await("removed").path("reason").asString()).isEqualTo("KICKED");
        refused(delete("boss", path + userId("binh")), 404, "NOT_FOUND");
        assertThat(alley(an.alley()).path("people")).hasSize(1);
        assertThat(page("binh").alley()).isNotEqualTo(an.alley());
    }

    private JsonNode alley(String id) {
        return ok(get("boss", "/admin/rooms/alleys"))
                .valueStream()
                .filter(one -> one.path("id").asString().equals(id))
                .findFirst()
                .orElseThrow();
    }
}
