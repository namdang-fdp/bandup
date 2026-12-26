package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.video.SfuServer;
import com.bandup.modules.room.service.CallBudgetService;
import com.bandup.modules.room.service.CallExitService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.stream.IntStream;

class RoomCallTest extends RoomTestBase {
    @Autowired CallExitService exits;
    @Autowired CallBudgetService budget;

    private String room;
    private int places;

    @BeforeEach
    void open() {
        room = together("an", "binh", "chi");
    }

    /** One page in the call. */
    private record Page(String cookie, String path) {}

    private Reply tryEnter(String cookie, String roomId) {
        return post(cookie, "/rooms/" + roomId + "/call/seats", null);
    }

    private Page call(String cookie) {
        String seat = ok(tryEnter(cookie, room)).path("id").asString();
        return new Page(cookie, "/rooms/" + room + "/call/seats/" + seat);
    }

    /** Every one gets another place, as in a browser. */
    private String offer(String... sources) {
        var tracks = new ArrayList<String>();
        for (String source : sources)
            tracks.add("{\"mid\":\"%d\",\"source\":\"%s\"}".formatted(places++, source));
        return "{\"sdp\":\"v=0\",\"tracks\":[" + String.join(",", tracks) + "]}";
    }

    private Reply tryPublish(Page page, String... sources) {
        return post(page.cookie(), page.path() + "/tracks", offer(sources));
    }

    /** Sends it and says so. Returns the track. */
    private String send(Page page, String source) {
        String track = ok(tryPublish(page, source)).at("/tracks/0/id").asString();
        ok(put(page.cookie(), page.path() + "/tracks/" + track, "{\"muted\":false}"));
        return track;
    }

    private Reply tryWatch(Page page, String quality, String... tracks) {
        var wanted = new ArrayList<String>();
        for (String track : tracks)
            wanted.add("{\"trackId\":\"%s\",\"quality\":\"%s\"}".formatted(track, quality));
        return post(
                page.cookie(),
                page.path() + "/views",
                "{\"tracks\":[" + String.join(",", wanted) + "]}");
    }

    private JsonNode watch(Page page, String quality, String... tracks) {
        var answer = ok(tryWatch(page, quality, tracks));
        assertThat(answer.path("views")).hasSize(tracks.length);
        ok(post(page.cookie(), page.path() + "/answer", "{\"sdp\":\"v=0\"}"));
        return answer.path("views");
    }

    private JsonNode state(String user) {
        return ok(get(user, "/rooms/" + room + "/call"));
    }

    private JsonNode person(String reader, String user) {
        String id = userId(user);
        for (var person : state(reader).path("people"))
            if (person.path("userId").asString().equals(id)) return person;
        return null;
    }

    private String line(Page page) {
        return jdbc.queryForObject(
                "SELECT line FROM room.call_seat WHERE id = ?::uuid",
                String.class,
                page.path().substring(page.path().lastIndexOf('/') + 1));
    }

    private List<String> gets(Page page) {
        return SFU.received(line(page));
    }

    private void lost(Reply reply) {
        refused(reply, 409, "CALL_SEAT_LOST");
    }

    private Reply beat(Page page) {
        return post(page.cookie(), page.path() + "/beat", null);
    }

    private long bytes(String kind) {
        return jdbc.queryForObject(
                "SELECT coalesce(sum(bytes), 0) FROM room.call_usage WHERE kind = ?",
                Long.class,
                kind);
    }

    private void used(long gigabytes) {
        jdbc.update(
                "INSERT INTO room.call_usage (hour, kind, bytes) VALUES"
                        + " (date_trunc('hour', now()), 'VIDEO', ?)"
                        + " ON CONFLICT (hour, kind) DO UPDATE SET bytes = excluded.bytes",
                gigabytes * 1_000_000_000);
    }

    @Test
    void twoPeopleHearAndSeeEachOther() {
        var an = call("an");
        var listener = visit("binh", room);
        var binh = call("binh");
        String mic = send(an, "MIC");
        String camera = send(an, "CAMERA");
        listener.await("changed", frame -> frame.path("part").asString().equals("CALL"));

        var seen = person("binh", "an");
        assertThat(each(seen.path("tracks"), "id")).containsExactly(mic, camera);
        assertThat(each(seen.path("tracks"), "source")).containsExactly("MIC", "CAMERA");
        assertThat(seen.path("me").asBoolean()).isFalse();
        assertThat(state("binh").path("seatId").asString()).isEqualTo(seat(binh));

        var views = watch(binh, "HIGH", mic, camera);
        assertThat(gets(binh)).containsExactlyInAnyOrder(mic, camera + "/a");
        assertThat(each(views, "mid")).doesNotHaveDuplicates();
    }

    private static String seat(Page page) {
        return page.path().substring(page.path().lastIndexOf('/') + 1);
    }

    @Test
    void aSeatComesWithTurnButWithoutAnyKeyOrLine() {
        var reply = tryEnter("an", room);
        assertThat(ok(reply).at("/iceServers/1/credential").asString()).isEqualTo("for-a-day");
        String track =
                ok(tryPublish(
                                new Page(
                                        "an",
                                        "/rooms/"
                                                + room
                                                + "/call/seats/"
                                                + reply.data().path("id").asString()),
                                "MIC"))
                        .toString();
        assertThat(reply.body().toString() + track + state("an"))
                .doesNotContain("line-", SfuServer.APP, SfuServer.TOKEN, SfuServer.TURN_TOKEN);
    }

    @Test
    void outsidersGetNothing() {
        var an = call("an");
        String mic = send(an, "MIC");
        ok(get("dung", "/auth/me"));

        refused(get("dung", "/rooms/" + room + "/call"), 404, "NOT_FOUND");
        refused(tryEnter("dung", room), 404, "NOT_FOUND");
        refused(tryWatch(new Page("dung", an.path()), "LOW", mic), 404, "NOT_FOUND");
        // In the room is not in the call yet.
        lost(tryWatch(new Page("binh", an.path()), "LOW", mic));
    }

    @Test
    void aTrackOfAnotherRoomIsNotThere() {
        var an = call("an");
        String mic = send(an, "MIC");
        String other = together("dung", "chi");
        String seat = ok(tryEnter("chi", other)).path("id").asString();
        var chi = new Page("chi", "/rooms/" + other + "/call/seats/" + seat);

        assertThat(ok(tryWatch(chi, "LOW", mic)).path("views")).isEmpty();
        assertThat(gets(chi)).isEmpty();
        // The seat does not open the first room either.
        lost(tryWatch(new Page("chi", "/rooms/" + room + "/call/seats/" + seat), "LOW", mic));
    }

    @Test
    void nobodyIsAskedForBeforeMediaFlows() {
        var an = call("an");
        String mic = ok(tryPublish(an, "MIC")).at("/tracks/0/id").asString();

        assertThat(person("binh", "an").path("tracks")).isEmpty();
        assertThat(person("an", "an").path("tracks")).hasSize(1);
        assertThat(ok(tryWatch(call("binh"), "LOW", mic)).path("views")).isEmpty();
    }

    @Test
    void anotherTabTakesTheSeat() {
        var first = call("an.one");
        String camera = send(first, "CAMERA");
        var socket = connect("an.one");
        var second = call("an.two");

        var frame = socket.await("call-ended");
        assertThat(frame.at("/data/reason").asString()).isEqualTo("MOVED");
        assertThat(frame.at("/data/seatId").asString()).isEqualTo(seat(first));
        lost(beat(first));
        lost(tryPublish(first, "MIC"));
        ok(beat(second));
        eventually(() -> assertThat(SFU.sent(line(first))).doesNotContain(camera));
        assertThat(state("binh").path("people")).hasSize(1);
    }

    @Test
    void aSeatBelongsToOneSession() {
        var mine = call("an.one");
        lost(beat(new Page("an.two", mine.path())));
        lost(tryPublish(new Page("binh", mine.path()), "MIC"));
        ok(delete("an.two", mine.path()));
        ok(beat(mine));

        ok(delete("an.one", "/rooms/connections"));
        lost(beat(mine));
    }

    @Test
    void whoeverIsRemovedIsCutOffAtTheProvider() {
        var an = call("an");
        var binh = call("binh");
        String anMic = send(an, "MIC");
        String binhMic = send(binh, "MIC");
        watch(an, "LOW", binhMic);
        watch(binh, "LOW", anMic);

        ok(delete("an", "/rooms/" + room + "/people/" + userId("binh")));

        eventually(() -> {
            assertThat(gets(binh)).isEmpty();
            assertThat(SFU.sent(line(binh))).isEmpty();
            assertThat(gets(an)).isEmpty();
        });
        assertThat(SFU.calls)
                .filteredOn(call -> call.path().contains(line(binh) + "/tracks/close"))
                .allMatch(call -> call.body().path("force").asBoolean());
        refused(tryWatch(binh, "LOW", anMic), 404, "NOT_FOUND");
        assertThat(state("an").path("people")).hasSize(1);
    }

    @Test
    void aRemovalDuringTheNegotiationStillCuts() {
        var binh = call("binh");
        String binhId = userId("binh");
        SFU.override =
                call -> {
                    if (call.path().endsWith("/tracks/new")) {
                        SFU.override = next -> null;
                        ok(delete("an", "/rooms/" + room + "/people/" + binhId));
                    }
                    return null;
                };
        lost(tryPublish(binh, "MIC"));
        eventually(() -> assertThat(SFU.sent(line(binh))).isEmpty());
    }

    @Test
    void closingTheRoomEndsTheCall() {
        var binh = call("binh");
        send(binh, "CAMERA");
        ok(delete("an", "/rooms/" + room));
        eventually(() -> assertThat(SFU.sent(line(binh))).isEmpty());
        refused(beat(binh), 409, "CALL_SEAT_LOST");
    }

    @Test
    void peopleWhoBlockedEachOtherGetNothingInARoomOfAThird() {
        var binh = call("binh");
        var chi = call("chi");
        String binhMic = send(binh, "MIC");
        String chiMic = send(chi, "MIC");
        watch(binh, "LOW", chiMic);
        watch(chi, "LOW", binhMic);

        block("binh", "chi");

        eventually(() -> {
            assertThat(gets(binh)).isEmpty();
            assertThat(gets(chi)).isEmpty();
        });
        assertThat(person("binh", "chi")).isNull();
        assertThat(person("chi", "binh")).isNull();
        assertThat(ok(tryWatch(chi, "LOW", binhMic)).path("views")).isEmpty();
        // Both are still in the call for everybody else.
        assertThat(state("an").path("people")).hasSize(2);
    }

    @Test
    void hidingSomebodyLastsUntilTheyAreShownAgain() {
        var an = call("an");
        var binh = call("binh");
        String camera = send(binh, "CAMERA");
        watch(an, "LOW", camera);
        String path = "/rooms/" + room + "/call/hidden/" + userId("binh");

        ok(put("an", path, null));
        eventually(() -> assertThat(gets(an)).isEmpty());
        assertThat(person("an", "binh").path("hidden").asBoolean()).isTrue();
        assertThat(person("an", "binh").path("tracks")).isEmpty();
        assertThat(person("chi", "binh").path("tracks")).hasSize(1);
        assertThat(ok(tryWatch(an, "LOW", camera)).path("views")).isEmpty();
        // A new page changes nothing about it.
        assertThat(ok(tryWatch(call("an"), "LOW", camera)).path("views")).isEmpty();

        ok(delete("an", path));
        watch(call("an"), "LOW", camera);
        refused(
                put("an", "/rooms/" + room + "/call/hidden/" + UUID.randomUUID(), null),
                404,
                "NOT_FOUND");
    }

    @Test
    void twelveFitAndTheThirteenthWaits() throws Exception {
        room = open("host", "PUBLIC", 50);
        var people = IntStream.range(0, 13).mapToObj(i -> "guest" + i).toList();
        for (String guest : people) ok(enter(guest, room, null));
        List<Callable<Reply>> all = new ArrayList<>();
        for (String guest : people) all.add(() -> tryEnter(guest, room));

        var replies = atOnce(all);
        assertThat(replies).filteredOn(reply -> reply.status() == 200).hasSize(12);
        assertThat(replies)
                .filteredOn(reply -> reply.status() != 200)
                .singleElement()
                .satisfies(reply -> refused(reply, 409, "CALL_FULL"));
    }

    @Test
    void sixCamerasAndOneScreen() {
        room = open("host", "PUBLIC", 50);
        var pages = new ArrayList<Page>();
        for (int i = 0; i < 7; i++) {
            ok(enter("guest" + i, room, null));
            pages.add(call("guest" + i));
        }
        for (int i = 0; i < 6; i++) send(pages.get(i), "CAMERA");
        refused(tryPublish(pages.get(6), "CAMERA"), 409, "CALL_CAMERAS_FULL");
        // The same person may start theirs again.
        send(pages.get(0), "CAMERA");

        send(pages.get(6), "SCREEN");
        refused(tryPublish(pages.get(0), "SCREEN"), 409, "CALL_SCREEN_TAKEN");
        ok(delete("guest6", pages.get(6).path()));
        send(pages.get(0), "SCREEN");
    }

    @Test
    void camerasAreSmallWhileTheRoomStudies() {
        var an = call("an");
        var binh = call("binh");
        String camera = send(an, "CAMERA");
        String view = watch(binh, "HIGH", camera).get(0).path("id").asString();
        assertThat(gets(binh)).containsExactly(camera + "/a");
        assertThat(state("binh").path("quality").asString()).isEqualTo("HIGH");

        ok(press("an", room, "START"));
        assertThat(state("binh").path("quality").asString()).isEqualTo("LOW");
        budget.soften();
        assertThat(gets(binh)).containsExactly(camera + "/b");

        String want = "{\"viewIds\":[\"" + view + "\"],\"quality\":\"HIGH\"}";
        var answer = ok(put("binh", binh.path() + "/views", want));
        assertThat(answer.path("quality").asString()).isEqualTo("LOW");
        assertThat(gets(binh)).containsExactly(camera + "/b");
        assertThat(watch(binh, "HIGH", camera).get(0).path("quality").asString()).isEqualTo("LOW");

        ok(press("an", room, "SKIP"));
        view = watch(binh, "LOW", camera).get(0).path("id").asString();
        ok(
                put(
                        "binh",
                        binh.path() + "/views",
                        "{\"viewIds\":[\"" + view + "\"],\"quality\":\"HIGH\"}"));
        eventually(() -> assertThat(gets(binh)).containsExactly(camera + "/a"));
    }

    @Test
    void theBrowserGivesPlacesBack() {
        var an = call("an");
        var binh = call("binh");
        String camera = send(an, "CAMERA");
        String view = watch(binh, "LOW", camera).get(0).path("id").asString();

        String body = "{\"sdp\":\"v=0\",\"trackIds\":[],\"viewIds\":[\"" + view + "\"]}";
        assertThat(ok(post("binh", binh.path() + "/close", body)).path("sdp").asString())
                .isEqualTo("v=0 answer");
        assertThat(gets(binh)).isEmpty();

        // Nobody closes what belongs to somebody else.
        String theirs = "{\"sdp\":\"v=0\",\"trackIds\":[\"" + camera + "\"],\"viewIds\":[]}";
        assertThat(ok(post("binh", binh.path() + "/close", theirs)).path("sdp").isNull()).isTrue();
        assertThat(SFU.sent(line(an))).containsExactly(camera);

        ok(post("an", an.path() + "/close", theirs));
        assertThat(SFU.sent(line(an))).isEmpty();
        assertThat(person("binh", "an").path("tracks")).isEmpty();
    }

    @Test
    void theHostTurnsAMicrophoneOffAndItMayComeBack() {
        var an = call("an");
        var binh = call("binh");
        send(binh, "MIC");
        var socket = connect("binh");
        String path = "/rooms/" + room + "/call/people/" + userId("binh") + "/silence";

        refused(post("chi", path, "{\"source\":\"MIC\"}"), 403, "NOT_HOST");
        ok(post("an", path, "{\"source\":\"MIC\"}"));

        assertThat(socket.await("call-silenced").at("/data/source").asString()).isEqualTo("MIC");
        eventually(() -> assertThat(SFU.sent(line(binh))).isEmpty());
        assertThat(person("an", "binh").path("tracks")).isEmpty();
        send(binh, "MIC");
        ok(beat(an));
    }

    @Test
    void aSeatWithoutASignIsGivenAway() {
        var an = call("an");
        var binh = call("binh");
        String mic = send(an, "MIC");
        jdbc.update("UPDATE room.call_seat SET seen_at = now() - interval '40 seconds'");
        ok(beat(binh));
        exits.leaveSilent(Instant.now());
        ok(beat(an));

        jdbc.update("UPDATE room.call_seat SET seen_at = now() - interval '50 seconds'");
        ok(beat(binh));
        exits.leaveSilent(Instant.now());
        lost(beat(an));
        ok(beat(binh));
        eventually(() -> assertThat(SFU.sent(line(an))).doesNotContain(mic));
    }

    @Test
    void countsWhatGoesOut() {
        var an = call("an");
        var binh = call("binh");
        String camera = send(an, "CAMERA");
        String mic = send(an, "MIC");
        budget.meter(Instant.now());
        assertThat(bytes("VIDEO")).isZero();

        watch(binh, "HIGH", camera, mic);
        budget.meter(Instant.now());
        // The meter runs once a day here.
        assertThat(bytes("VIDEO")).isEqualTo(450L * 125 * 11 / 10 * 86_400);
        assertThat(bytes("AUDIO")).isEqualTo(32L * 125 * 11 / 10 * 86_400);

        ok(put("an", an.path() + "/tracks/" + mic, "{\"muted\":true}"));
        budget.meter(Instant.now());
        assertThat(bytes("VIDEO")).isEqualTo(2 * 450L * 125 * 11 / 10 * 86_400);
        assertThat(bytes("AUDIO")).isEqualTo(32L * 125 * 11 / 10 * 86_400);
    }

    @Test
    void afterTheMinutesOfADayOnlyVoicesAreLeft() {
        var an = call("an");
        var binh = call("binh");
        String camera = send(an, "CAMERA");
        String mic = send(an, "MIC");
        watch(binh, "LOW", camera, mic);
        budget.meter(Instant.now());
        assertThat(state("binh").path("minutesLeft").asInt()).isEqualTo(179);
        assertThat(state("an").path("minutesLeft").asInt()).isEqualTo(179);

        jdbc.update(
                "UPDATE room.call_minutes SET minutes = 179 WHERE user_id = ?::uuid",
                userId("binh"));
        budget.meter(Instant.now());

        eventually(() -> assertThat(gets(binh)).containsExactly(mic));
        assertThat(state("binh").path("minutesLeft").asInt()).isZero();
        refused(tryWatch(binh, "LOW", camera), 409, "CALL_MINUTES_USED");
        refused(tryPublish(binh, "CAMERA"), 409, "CALL_MINUTES_USED");
        send(binh, "MIC");
        // The others go on.
        assertThat(SFU.sent(line(an))).containsExactlyInAnyOrder(camera, mic);
        watch(call("chi"), "LOW", camera);
    }

    @Test
    void atTheFirstCapEveryRoomOnlyHears() {
        var an = call("an");
        var binh = call("binh");
        String camera = send(an, "CAMERA");
        String mic = send(an, "MIC");
        watch(binh, "LOW", camera, mic);
        used(899);
        assertThat(state("an").path("mode").asString()).isEqualTo("FULL");

        used(900);
        budget.meter(Instant.now());

        assertThat(state("an").path("mode").asString()).isEqualTo("AUDIO_ONLY");
        eventually(() -> {
            assertThat(gets(binh)).containsExactly(mic);
            assertThat(SFU.sent(line(an))).containsExactly(mic);
        });
        refused(tryPublish(an, "CAMERA"), 409, "CALL_AUDIO_ONLY");
        refused(tryPublish(an, "SCREEN"), 409, "CALL_AUDIO_ONLY");
        send(binh, "MIC");
        call("chi");
    }

    @Test
    void atTheSecondCapThereAreNoCalls() {
        var an = call("an");
        String mic = send(an, "MIC");
        var socket = connect("an");
        used(980);
        budget.meter(Instant.now());

        assertThat(socket.await("call-ended").at("/data/reason").asString()).isEqualTo("PAUSED");
        eventually(() -> assertThat(SFU.sent(line(an))).doesNotContain(mic));
        assertThat(state("an").path("mode").asString()).isEqualTo("OFF");
        refused(tryEnter("an", room), 503, "CALL_PAUSED");
    }

    @Test
    void theLargerOfEstimateAndMeasurementCounts() {
        used(100);
        jdbc.update(
                "INSERT INTO room.call_measure (month, bytes, measured_at) VALUES"
                        + " (date_trunc('month', now() AT TIME ZONE 'UTC')::date, 950000000000, now())");
        assertThat(state("an").path("mode").asString()).isEqualTo("AUDIO_ONLY");

        // Last month is paid.
        jdbc.update("UPDATE room.call_measure SET month = (month - interval '1 month')::date");
        jdbc.update(
                "UPDATE room.call_usage SET hour = hour - interval '32 days', bytes = 990000000000");
        assertThat(state("an").path("mode").asString()).isEqualTo("FULL");
    }

    @Test
    void aFailingProviderLeavesNothingBehind() {
        SFU.override = call -> SfuServer.error(500, "internal_error");
        var reply = tryEnter("an", room);
        refused(reply, 503, "CALL_UNAVAILABLE");
        assertThat(reply.body().toString()).doesNotContain("internal_error", "secret");
        assertThat(state("binh").path("people")).isEmpty();

        SFU.override = call -> null;
        var an = call("an");
        SFU.override = call -> SfuServer.error(500, "internal_error");
        refused(tryPublish(an, "CAMERA"), 503, "CALL_UNAVAILABLE");
        SFU.override = call -> null;
        assertThat(person("an", "an").path("tracks")).isEmpty();
        send(an, "CAMERA");
    }

    @Test
    void aCutThatFailedIsRepeated() {
        var binh = call("binh");
        send(binh, "MIC");
        SFU.override = call -> SfuServer.error(500, "internal_error");
        ok(delete("an", "/rooms/" + room + "/people/" + userId("binh")));
        eventually(() -> assertThat(SFU.calls.getLast().path()).endsWith("/tracks/close"));
        assertThat(SFU.sent(line(binh))).hasSize(1);

        SFU.override = call -> null;
        exits.cut();
        assertThat(SFU.sent(line(binh))).isEmpty();
        int calls = SFU.calls.size();
        exits.cut();
        assertThat(SFU.calls).hasSize(calls);
    }

    @Test
    void whoeverIsLockedOutMayNotCall() {
        jdbc.update(
                "INSERT INTO room.call_lock (user_id, locked_by, created_at) VALUES (?::uuid, ?::uuid, now())",
                userId("binh"),
                userId("an"));
        refused(tryEnter("binh", room), 403, "CALL_LOCKED");
    }

    @Test
    void oldCallsAreForgotten() {
        var an = call("an");
        send(an, "MIC");
        ok(delete("an", an.path()));
        jdbc.update("UPDATE room.call_seat SET left_at = left_at - interval '29 days'");
        budget.keep(Instant.now());
        assertThat(rows("room.call_track")).isOne();
        budget.keep(Instant.now().plus(Duration.ofDays(2)));
        assertThat(rows("room.call_seat")).isZero();
        assertThat(rows("room.call_track")).isZero();
    }

    private int rows(String table) {
        return jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class);
    }

    @Test
    void refusesWhatIsNotAnOffer() {
        var an = call("an");
        refused(tryPublish(an, "MIC", "MIC"), 400, "INVALID_REQUEST");
        refused(post("an", an.path() + "/tracks", "{\"tracks\":[]}"), 400, "INVALID_REQUEST");
        refused(
                post(
                        "an",
                        an.path() + "/tracks",
                        "{\"sdp\":\"v=0\",\"tracks\":[{\"mid\":\"../0\",\"source\":\"MIC\"}]}"),
                400,
                "INVALID_REQUEST");
        refused(
                post("an", an.path() + "/tracks", "{\"sdp\":\"v=0\",\"tracks\":[{\"mid\":\"0\"}]}"),
                400,
                "INVALID_REQUEST");
    }
}
