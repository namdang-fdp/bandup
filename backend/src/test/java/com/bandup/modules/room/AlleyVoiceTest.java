package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

import java.util.List;

/** Who may hear whom in the alley. The provider is a fake one. */
class AlleyVoiceTest extends AlleyTestBase {
    private Page an;
    private Page binh;
    private int places;

    @BeforeEach
    void stroll() {
        an = page("an").look();
        binh = page("binh").look();
    }

    /** One page in the call. */
    private record Seat(String cookie, String path) {}

    private Seat call(String cookie, String alley) {
        var reply = post(cookie, "/rooms/" + alley + "/call/seats", null);
        return new Seat(
                cookie, "/rooms/" + alley + "/call/seats/" + ok(reply).path("id").asString());
    }

    private Reply tryPublish(Seat seat, String source) {
        return post(
                seat.cookie(),
                seat.path() + "/tracks",
                "{\"sdp\":\"v=0\",\"tracks\":[{\"mid\":\"%d\",\"source\":\"%s\"}]}"
                        .formatted(places++, source));
    }

    private String talk(Seat seat) {
        String track = ok(tryPublish(seat, "MIC")).at("/tracks/0/id").asString();
        ok(put(seat.cookie(), seat.path() + "/tracks/" + track, "{\"muted\":false}"));
        return track;
    }

    private JsonNode listen(Seat seat, String track) {
        return ok(post(
                        seat.cookie(),
                        seat.path() + "/views",
                        "{\"tracks\":[{\"trackId\":\"%s\",\"quality\":\"LOW\"}]}".formatted(track)))
                .path("views");
    }

    private List<String> gets(Seat seat) {
        return SFU.received(
                jdbc.queryForObject(
                        "SELECT line FROM room.call_seat WHERE id = ?::uuid",
                        String.class,
                        seat.path().substring(seat.path().lastIndexOf('/') + 1)));
    }

    private void meet(double anZ, double binhZ) {
        an.walk(0, anZ);
        binh.walk(1, binhZ);
        an.sees(userId("binh"), 1);
        binh.sees(userId("an"), 0);
    }

    @Test
    void neighboursHearEachOtherAndTheRestIsRefused() {
        var speaker = call("an", an.alley());
        var listener = call("binh", an.alley());
        String mic = talk(speaker);
        assertThat(listen(listener, mic)).as("nobody knows where they are").isEmpty();
        meet(-2, -8);
        assertThat(listen(listener, mic)).hasSize(1);
        assertThat(gets(listener)).containsExactly(mic);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM room.call_track", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void nobodyListensFromFarAwayOrThroughTheWall() {
        var chi = page("chi").look();
        var speaker = call("an", an.alley());
        String mic = talk(speaker);
        an.walk(0, -2);
        binh.walk(0.5, -20);
        chi.walk("CAFE", 0.5, -40);
        an.sees(userId("binh"), 0.5);
        assertThat(listen(call("binh", an.alley()), mic)).isEmpty();
        assertThat(listen(call("chi", an.alley()), mic)).isEmpty();
    }

    @Test
    void whoWalksAwayIsCutOffAtTheProvider() {
        var speaker = call("an", an.alley());
        var listener = call("binh", an.alley());
        String mic = talk(speaker);
        meet(-2, -8);
        assertThat(listen(listener, mic)).hasSize(1);
        eventually(() -> {
            // As fast as anybody can run, whatever their browser does.
            binh.walk(1, -20);
            assertThat(gets(listener)).isEmpty();
        });
        assertThat(listen(listener, mic)).isEmpty();
        assertThat(gets(listener)).isEmpty();
    }

    @Test
    void theAlleyCarriesNoPictures() {
        var seat = call("an", an.alley());
        refused(tryPublish(seat, "CAMERA"), 409, "CALL_AUDIO_ONLY");
        refused(tryPublish(seat, "SCREEN"), 409, "CALL_AUDIO_ONLY");
        assertThat(talk(seat)).isNotBlank();
    }

    @Test
    void aBlockSilencesAtOnce() {
        var speaker = call("an", an.alley());
        var listener = call("binh", an.alley());
        String mic = talk(speaker);
        meet(-2, -8);
        listen(listener, mic);
        block("an", "binh");
        eventually(() -> assertThat(gets(listener)).isEmpty());
        assertThat(listen(listener, mic)).isEmpty();
    }

    @Test
    void whoComesFromAStudyRoomLeavesItsCallAndWhoLeavesTheAlleyHasNoSeat() {
        String room = together("chi", "dung");
        var before = call("chi", room);
        var chi = page("chi");
        var seat = call("chi", chi.alley());
        refused(post("chi", before.path() + "/beat", null), 409, "CALL_SEAT_LOST");
        ok(post("chi", seat.path() + "/beat", null));
        ok(delete("chi", "/alleys/" + chi.alley() + "/visits/" + chi.visit()));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM room.call_seat WHERE left_at IS NULL",
                                Integer.class))
                .isZero();
    }

    @Test
    void withoutCallsOrPastTheCapTheAlleyStaysOpen() {
        jdbc.update(
                "INSERT INTO room.call_usage (hour, kind, bytes) VALUES"
                        + " (date_trunc('hour', now()), 'VIDEO', 990000000000)");
        refused(post("an", "/rooms/" + an.alley() + "/call/seats", null), 503, "CALL_PAUSED");
        level("CALLS", "OFF");
        assertThat(page("an.tab").answer().path("calls").asBoolean()).isFalse();
    }
}
