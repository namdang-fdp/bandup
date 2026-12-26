package com.bandup.infrastructure.video;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.function.Function;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

/**
 * Stands in for Cloudflare over real HTTP. It keeps lines and tracks like the real one but forwards
 * no media; tools/fake-sfu does that for browsers.
 */
public final class SfuServer {
    public static final String APP = "fixture-app";
    public static final String TOKEN = "fixture-sfu-token";
    public static final String TURN_KEY = "fixture-turn-key";
    public static final String TURN_TOKEN = "fixture-turn-token";
    public static final String ANALYTICS_TOKEN = "fixture-analytics-token";
    private static final JsonMapper JSON = JsonMapper.shared();

    public record Call(String method, String path, String authorization, JsonNode body) {}

    public record Reply(int status, String body) {}

    /** One place of a line. */
    private record Place(String name, String from, String rid) {}

    private final HttpServer server;
    private final Map<String, Map<String, Place>> lines = new HashMap<>();

    private int given;

    /** Requests in order. */
    public final List<Call> calls = new CopyOnWriteArrayList<>();

    /** Answers instead of the usual behaviour unless it returns null. */
    public volatile Function<Call, Reply> override;

    public SfuServer() {
        try {
            server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        reset();
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.createContext("/", this::handle);
        server.start();
    }

    public String url() {
        return "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
    }

    public synchronized void reset() {
        calls.clear();
        lines.clear();
        given = 0;
        override = call -> null;
    }

    public void stop() {
        server.stop(0);
    }

    /** What this line still gets, as "track" or "track/quality". */
    public synchronized List<String> received(String line) {
        return lines.getOrDefault(line, Map.of()).values().stream()
                .filter(place -> place.from() != null && alive(place))
                .map(place -> place.name() + (place.rid() == null ? "" : "/" + place.rid()))
                .toList();
    }

    /** What this line still sends. */
    public synchronized List<String> sent(String line) {
        return lines.getOrDefault(line, Map.of()).values().stream()
                .filter(place -> place.from() == null)
                .map(Place::name)
                .toList();
    }

    private boolean alive(Place place) {
        return lines.getOrDefault(place.from(), Map.of()).values().stream()
                .anyMatch(sent -> sent.from() == null && sent.name().equals(place.name()));
    }

    public static Reply error(int status, String code) {
        return new Reply(
                status,
                JSON.writeValueAsString(
                        Map.of("errorCode", code, "errorDescription", "secret-in-an-error")));
    }

    private void handle(HttpExchange ex) throws IOException {
        try (ex) {
            byte[] sent = ex.getRequestBody().readAllBytes();
            var call =
                    new Call(
                            ex.getRequestMethod(),
                            ex.getRequestURI().getPath(),
                            ex.getRequestHeaders().getFirst("Authorization"),
                            sent.length == 0 ? null : JSON.readTree(sent));
            calls.add(call);
            var reply = override.apply(call);
            if (reply == null) reply = answer(call);
            byte[] bytes = reply.body().getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(reply.status(), bytes.length);
            ex.getResponseBody().write(bytes);
        }
    }

    private synchronized Reply answer(Call call) {
        if (call.path().startsWith("/v1/turn/keys/" + TURN_KEY)) return turn(call);
        if (!("Bearer " + TOKEN).equals(call.authorization())) return error(401, "unauthorized");
        var parts = call.path().split("/");
        if (call.path().equals("/v1/apps/" + APP + "/sessions/new")) {
            String line = "line-" + (lines.size() + 1);
            lines.put(line, new TreeMap<>());
            return ok(Map.of("sessionId", line));
        }
        var places = lines.get(parts[5]);
        if (places == null) return error(410, "session_error");
        return switch (parts[parts.length - 1]) {
            case "new" -> open(call.body(), places);
            case "update" -> update(call.body(), places);
            case "close" -> close(call.body(), places);
            case "renegotiate" -> ok(Map.of());
            default -> error(404, "not_found");
        };
    }

    private static Reply turn(Call call) {
        if (!("Bearer " + TURN_TOKEN).equals(call.authorization()))
            return error(401, "unauthorized");
        return ok(
                Map.of(
                        "iceServers",
                        List.of(
                                Map.of(
                                        "urls",
                                        List.of(
                                                "stun:stun.example.test:3478",
                                                "stun:stun.example.test:53")),
                                Map.of(
                                        "urls",
                                        List.of(
                                                "turn:turn.example.test:3478?transport=udp",
                                                "turn:turn.example.test:53?transport=udp",
                                                "turns:turn.example.test:443?transport=tcp"),
                                        "username",
                                        "learner",
                                        "credential",
                                        "for-a-day"))));
    }

    private Reply open(JsonNode body, Map<String, Place> places) {
        var answers = new ArrayList<Map<String, Object>>();
        boolean offered = false;
        for (var track : body.path("tracks")) {
            String name = track.path("trackName").asString();
            if (track.path("location").asString().equals("local")) {
                String mid = track.path("mid").asString();
                places.put(mid, new Place(name, null, null));
                answers.add(Map.of("mid", mid, "trackName", name));
                continue;
            }
            var place =
                    new Place(
                            name,
                            track.path("sessionId").asString(),
                            track.at("/simulcast/preferredRid").asString(null));
            if (!alive(place)) {
                answers.add(
                        Map.of(
                                "trackName",
                                name,
                                "sessionId",
                                place.from(),
                                "errorCode",
                                "not_found_track_error"));
                continue;
            }
            String mid = "in-" + ++given;
            places.put(mid, place);
            offered = true;
            answers.add(Map.of("mid", mid, "trackName", name, "sessionId", place.from()));
        }
        boolean publishing = body.has("sessionDescription");
        var answer = new HashMap<String, Object>();
        answer.put("requiresImmediateRenegotiation", offered);
        answer.put("tracks", answers);
        if (publishing) answer.put("sessionDescription", description("answer"));
        else if (offered) answer.put("sessionDescription", description("offer"));
        return ok(answer);
    }

    private static Reply update(JsonNode body, Map<String, Place> places) {
        for (var track : body.path("tracks"))
            places.computeIfPresent(
                    track.path("mid").asString(),
                    (mid, place) ->
                            new Place(
                                    place.name(),
                                    place.from(),
                                    track.at("/simulcast/preferredRid").asString()));
        return ok(Map.of("tracks", List.of()));
    }

    private static Reply close(JsonNode body, Map<String, Place> places) {
        for (var track : body.path("tracks")) places.remove(track.path("mid").asString());
        return ok(
                body.has("sessionDescription")
                        ? Map.of("sessionDescription", description("answer"), "tracks", List.of())
                        : Map.of("tracks", List.of()));
    }

    private static Map<String, String> description(String type) {
        return Map.of("type", type, "sdp", "v=0 " + type);
    }

    private static Reply ok(Object body) {
        return new Reply(200, JSON.writeValueAsString(body));
    }
}
