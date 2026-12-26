package com.bandup.infrastructure.video;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.infrastructure.video.VideoProvider.Incoming;
import com.bandup.infrastructure.video.VideoProvider.Layer;
import com.bandup.infrastructure.video.VideoProvider.Outgoing;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.List;
import java.util.Set;

class CloudflareVideoAdapterTest {
    private static final SfuServer SFU = new SfuServer();
    private static final JsonMapper JSON = JsonMapper.shared();

    private final VideoProvider video = adapter(SfuServer.TOKEN, SfuServer.TURN_TOKEN, "");

    private static VideoProvider adapter(String token, String turn, String analytics) {
        return new CloudflareVideoAdapter(
                new CloudflareProperties(
                        SFU.url(),
                        SFU.url() + "/graphql",
                        SfuServer.APP,
                        token,
                        turn.isBlank() ? "" : SfuServer.TURN_KEY,
                        turn,
                        analytics.isBlank() ? "" : "account",
                        analytics),
                JSON);
    }

    @BeforeEach
    void reset() {
        SFU.reset();
    }

    @AfterAll
    static void stop() {
        SFU.stop();
    }

    private static SfuServer.Call last() {
        return SFU.calls.getLast();
    }

    private static void sentLast(String method, String path, String body) {
        assertThat(last().method()).isEqualTo(method);
        assertThat(last().path()).isEqualTo("/v1/apps/fixture-app/sessions/" + path);
        assertThat(last().authorization()).isEqualTo("Bearer " + SfuServer.TOKEN);
        assertThat(last().body()).isEqualTo(JSON.readTree(body));
    }

    @Test
    void admitsWithTurnServersABrowserCanReach() {
        var admission = video.admit();

        assertThat(admission.line()).isEqualTo("line-1");
        assertThat(admission.iceServers())
                .flatExtracting(VideoProvider.IceServer::urls)
                .containsExactly(
                        "stun:stun.example.test:3478",
                        "turn:turn.example.test:3478?transport=udp",
                        "turns:turn.example.test:443?transport=tcp");
        assertThat(admission.iceServers().getLast().credential()).isEqualTo("for-a-day");
        assertThat(SFU.calls.getFirst().path()).isEqualTo("/v1/apps/fixture-app/sessions/new");
        assertThat(last().path())
                .isEqualTo("/v1/turn/keys/fixture-turn-key/credentials/generate-ice-servers");
        assertThat(last().body()).isEqualTo(JSON.readTree("{\"ttl\":86400}"));
    }

    @Test
    void admitsWithoutTurnWhenItIsMissingOrBroken() {
        assertThat(adapter(SfuServer.TOKEN, "", "").admit().iceServers())
                .flatExtracting(VideoProvider.IceServer::urls)
                .containsExactly("stun:stun.cloudflare.com:3478");
        assertThat(adapter(SfuServer.TOKEN, "wrong", "").admit().iceServers())
                .flatExtracting(VideoProvider.IceServer::urls)
                .containsExactly("stun:stun.cloudflare.com:3478");
    }

    @Test
    void publishesUnderOurNames() {
        String line = video.admit().line();
        String answer =
                video.publish(
                        line,
                        "v=0 mine",
                        List.of(new Outgoing("0", "mic"), new Outgoing("1", "camera")));

        assertThat(answer).isEqualTo("v=0 answer");
        sentLast(
                "POST",
                "line-1/tracks/new",
                """
                {"sessionDescription":{"type":"offer","sdp":"v=0 mine"},
                 "tracks":[{"location":"local","mid":"0","trackName":"mic"},
                           {"location":"local","mid":"1","trackName":"camera"}]}
                """);
    }

    @Test
    void subscribesToWhatIsThereAndSaysWhatIsNot() {
        String sender = video.admit().line();
        video.publish(sender, "v=0", List.of(new Outgoing("0", "mic"), new Outgoing("1", "cam")));
        String viewer = video.admit().line();

        var delivery =
                video.subscribe(
                        viewer,
                        List.of(
                                new Incoming(sender, "mic", null),
                                new Incoming(sender, "cam", Layer.LOW),
                                new Incoming(sender, "gone", null)));

        assertThat(delivery.offer()).isEqualTo("v=0 offer");
        assertThat(delivery.places())
                .containsExactly(
                        new VideoProvider.Place("mic", "in-1"),
                        new VideoProvider.Place("cam", "in-2"),
                        new VideoProvider.Place("gone", null));
        sentLast(
                "POST",
                "line-2/tracks/new",
                """
                {"tracks":[
                  {"location":"remote","sessionId":"line-1","trackName":"mic"},
                  {"location":"remote","sessionId":"line-1","trackName":"cam","simulcast":
                    {"preferredRid":"b","priorityOrdering":"none","ridNotAvailable":"asciibetical"}},
                  {"location":"remote","sessionId":"line-1","trackName":"gone"}]}
                """);

        video.answer(viewer, "v=0 fine");
        sentLast(
                "PUT",
                "line-2/renegotiate",
                """
                {"sessionDescription":{"type":"answer","sdp":"v=0 fine"}}
                """);

        video.prefer(viewer, "in-2", new Incoming(sender, "cam", Layer.HIGH));
        sentLast(
                "PUT",
                "line-2/tracks/update",
                """
                {"tracks":[{"location":"remote","sessionId":"line-1","trackName":"cam","mid":"in-2",
                  "simulcast":{"preferredRid":"a","priorityOrdering":"asciibetical",
                               "ridNotAvailable":"asciibetical"}}]}
                """);
        assertThat(SFU.received(viewer)).containsExactly("mic", "cam/a");
    }

    @Test
    void closesWithTheBrowserOrWithoutIt() {
        String line = video.admit().line();
        video.publish(line, "v=0", List.of(new Outgoing("0", "mic"), new Outgoing("1", "cam")));

        assertThat(video.close(line, "v=0 less", List.of("1"))).isEqualTo("v=0 answer");
        sentLast(
                "PUT",
                "line-1/tracks/close",
                """
                {"sessionDescription":{"type":"offer","sdp":"v=0 less"},
                 "tracks":[{"mid":"1"}],"force":false}
                """);

        video.cut(line, Set.of("0"));
        sentLast(
                "PUT",
                "line-1/tracks/close",
                """
                {"tracks":[{"mid":"0"}],"force":true}
                """);
        assertThat(SFU.sent(line)).isEmpty();
    }

    @Test
    void aForgottenLineIsAsGoodAsCut() {
        SFU.override = call -> SfuServer.error(410, "session_error");

        assertThatCode(() -> video.cut("line-1", Set.of("0"))).doesNotThrowAnyException();
        assertThatThrownBy(() -> video.close("line-1", "v=0", List.of("0")))
                .isInstanceOf(VideoUnavailableException.class);
    }

    @Test
    void neverRepeatsWhatTheProviderWroteOrAKey() {
        SFU.override = call -> SfuServer.error(400, "invalid_sdp");
        assertThatThrownBy(() -> video.publish("line-1", "v=0", List.of()))
                .isInstanceOf(VideoUnavailableException.class)
                .hasMessage("invalid_sdp")
                .hasNoCause();

        SFU.override = call -> SfuServer.error(500, "key is " + SfuServer.TOKEN);
        assertThatThrownBy(video::admit).hasMessage("UNKNOWN").hasNoCause();

        SFU.override = call -> new SfuServer.Reply(502, "<html>" + SfuServer.TOKEN);
        assertThatThrownBy(video::admit).hasMessage("HTTP_502").hasNoCause();

        SFU.override = call -> new SfuServer.Reply(200, "not json");
        assertThatThrownBy(video::admit).hasMessage("MALFORMED_ANSWER").hasNoCause();

        // The connection dies before an answer.
        SFU.override = null;
        assertThatThrownBy(() -> video.answer("line-9", "v=0"))
                .isInstanceOf(VideoUnavailableException.class)
                .hasNoCause();
    }

    @Test
    void staysOffWithoutKeys() {
        var off = adapter("", "", "");
        assertThat(off.available()).isFalse();
        assertThatThrownBy(off::admit).hasMessage("NOT_CONFIGURED");
        assertThat(SFU.calls).isEmpty();
    }

    @Test
    void readsWhatCloudflareCounted() {
        var since = Instant.parse("2026-12-01T00:00:00Z");
        var until = Instant.parse("2026-12-26T00:00:00Z");
        assertThat(video.measuredBytes(since, until)).isEmpty();
        assertThat(SFU.calls).isEmpty();

        var counting = adapter(SfuServer.TOKEN, "", SfuServer.ANALYTICS_TOKEN);
        SFU.override =
                call ->
                        new SfuServer.Reply(
                                200,
                                """
                                {"data":{"viewer":{"accounts":[{"callsUsageAdaptiveGroups":
                                  [{"sum":{"egressBytes":1234567890123}}]}]}}}
                                """);
        assertThat(counting.measuredBytes(since, until)).hasValue(1_234_567_890_123L);
        assertThat(last().path()).isEqualTo("/v1/graphql");
        assertThat(last().authorization()).isEqualTo("Bearer " + SfuServer.ANALYTICS_TOKEN);
        assertThat(last().body().path("variables"))
                .isEqualTo(
                        JSON.readTree(
                                """
                                {"account":"account","app":"fixture-app",
                                 "since":"2026-12-01T00:00:00Z","until":"2026-12-26T00:00:00Z"}
                                """));

        SFU.override = call -> new SfuServer.Reply(200, "{\"errors\":[{\"message\":\"no\"}]}");
        assertThatThrownBy(() -> counting.measuredBytes(since, until)).hasMessage("GRAPHQL");
    }
}
