package com.bandup.infrastructure.video;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.http.HttpClient;
import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.OptionalLong;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.StreamSupport;

/** Cloudflare Realtime SFU and TURN over their HTTP API. A line is one of their sessions. */
@Component
@EnableConfigurationProperties(CloudflareProperties.class)
public class CloudflareVideoAdapter implements VideoProvider {
    private static final Pattern CODE = Pattern.compile("[A-Za-z0-9_]{1,60}");
    private static final Set<Integer> GONE = Set.of(404, 410);
    private static final Duration TURN_LASTS = Duration.ofHours(24);

    /** Browsers refuse to talk to this port and wait for it. */
    private static final String REFUSED_PORT = ":53";

    private static final IceServer STUN =
            new IceServer(List.of("stun:stun.cloudflare.com:3478"), null, null);

    /** What the browser calls the two qualities of a camera, the better one first. */
    private static final Map<Layer, String> RIDS = Map.of(Layer.HIGH, "a", Layer.LOW, "b");

    /** Written as Cloudflare names it, not documented there and labelled alpha (ADR-014). */
    private static final String USAGE =
            """
            query Usage($account: string!, $app: string!, $since: Time!, $until: Time!) {
              viewer {
                accounts(filter: {accountTag: $account}) {
                  callsUsageAdaptiveGroups(
                    limit: 1
                    filter: {appId: $app, datetime_geq: $since, datetime_lt: $until}
                  ) {
                    sum { egressBytes }
                  }
                }
              }
            }
            """;

    private final CloudflareProperties properties;
    private final ObjectMapper mapper;
    private final RestClient client;

    CloudflareVideoAdapter(CloudflareProperties properties, ObjectMapper mapper) {
        this.properties = properties;
        this.mapper = mapper;
        var factory =
                new JdkClientHttpRequestFactory(
                        HttpClient.newBuilder()
                                .followRedirects(HttpClient.Redirect.NEVER)
                                .connectTimeout(Duration.ofSeconds(3))
                                .build());
        // Somebody waits for every one of these calls.
        factory.setReadTimeout(Duration.ofSeconds(8));
        client = RestClient.builder().requestFactory(factory).build();
    }

    @Override
    public boolean available() {
        return properties.calls();
    }

    @Override
    public Admission admit() {
        String line = post("/sessions/new", null).path("sessionId").asString("");
        if (line.isBlank()) throw new VideoUnavailableException("MALFORMED_ANSWER");
        return new Admission(line, iceServers());
    }

    /** Without TURN a call still works on most networks, so its failure ends nothing. */
    private List<IceServer> iceServers() {
        if (!properties.turn()) return List.of(STUN);
        try {
            var answer =
                    send(
                            HttpMethod.POST,
                            properties.baseUrl()
                                    + "/turn/keys/"
                                    + properties.turnKeyId()
                                    + "/credentials/generate-ice-servers",
                            properties.turnToken(),
                            Map.of("ttl", TURN_LASTS.toSeconds()));
            var servers =
                    StreamSupport.stream(answer.path("iceServers").spliterator(), false)
                            .map(CloudflareVideoAdapter::iceServer)
                            .filter(server -> !server.urls().isEmpty())
                            .toList();
            return servers.isEmpty() ? List.of(STUN) : servers;
        } catch (VideoUnavailableException e) {
            return List.of(STUN);
        }
    }

    private static IceServer iceServer(JsonNode server) {
        var urls = server.path("urls");
        return new IceServer(
                (urls.isArray()
                                ? StreamSupport.stream(urls.spliterator(), false)
                                : List.of(urls).stream())
                        .map(url -> url.asString(""))
                        .filter(url -> !url.isBlank() && !url.contains(REFUSED_PORT))
                        .toList(),
                server.path("username").asString(null),
                server.path("credential").asString(null));
    }

    @Override
    public String publish(String line, String offer, List<Outgoing> tracks) {
        var answer =
                post(
                        path(line, "tracks/new"),
                        Map.of(
                                "sessionDescription",
                                description("offer", offer),
                                "tracks",
                                tracks.stream()
                                        .map(track ->
                                                Map.of(
                                                        "location", "local",
                                                        "mid", track.mid(),
                                                        "trackName", track.name()))
                                        .toList()));
        for (var track : answer.path("tracks")) refuseError(track);
        return sdp(answer);
    }

    @Override
    public Delivery subscribe(String line, List<Incoming> tracks) {
        var answer =
                post(
                        path(line, "tracks/new"),
                        Map.of("tracks", tracks.stream().map(this::remote).toList()));
        // One that failed does not take the others with it.
        Map<String, String> mids = new HashMap<>();
        for (var track : answer.path("tracks"))
            if (code(track) == null && !track.path("mid").asString("").isBlank())
                mids.put(track.path("trackName").asString(""), track.path("mid").asString());
        return new Delivery(
                answer.path("requiresImmediateRenegotiation").asBoolean(false) ? sdp(answer) : null,
                tracks.stream()
                        .map(track -> new Place(track.name(), mids.get(track.name())))
                        .toList());
    }

    @Override
    public void answer(String line, String sdp) {
        put(path(line, "renegotiate"), Map.of("sessionDescription", description("answer", sdp)));
    }

    @Override
    public void prefer(String line, String mid, Incoming track) {
        var update = remote(track);
        update.put("mid", mid);
        var answer = put(path(line, "tracks/update"), Map.of("tracks", List.of(update)));
        for (var result : answer.path("tracks")) refuseError(result);
    }

    @Override
    public String close(String line, String offer, Collection<String> mids) {
        return sdp(
                put(
                        path(line, "tracks/close"),
                        Map.of(
                                "sessionDescription",
                                description("offer", offer),
                                "tracks",
                                places(mids),
                                "force",
                                false)));
    }

    @Override
    public void cut(String line, Set<String> mids) {
        if (mids.isEmpty()) return;
        try {
            put(path(line, "tracks/close"), Map.of("tracks", places(mids), "force", true));
        } catch (VideoUnavailableException e) {
            // Cloudflare forgets a line by itself, and then nothing flows over it either.
            if (!"GONE".equals(e.getMessage())) throw e;
        }
    }

    @Override
    public OptionalLong measuredBytes(Instant since, Instant until) {
        if (!properties.analytics()) return OptionalLong.empty();
        var answer =
                send(
                        HttpMethod.POST,
                        properties.graphqlUrl(),
                        properties.analyticsToken(),
                        Map.of(
                                "query",
                                USAGE,
                                "variables",
                                Map.of(
                                        "account", properties.accountId(),
                                        "app", properties.appId(),
                                        "since", since.toString(),
                                        "until", until.toString())));
        if (!answer.path("errors").isEmpty()) throw new VideoUnavailableException("GRAPHQL");
        var groups = answer.at("/data/viewer/accounts/0/callsUsageAdaptiveGroups");
        if (!groups.isArray()) throw new VideoUnavailableException("MALFORMED_ANSWER");
        long bytes = 0;
        for (var group : groups) bytes += group.at("/sum/egressBytes").asLong(0);
        return OptionalLong.of(bytes);
    }

    private Map<String, Object> remote(Incoming track) {
        var wanted = new HashMap<String, Object>();
        wanted.put("location", "remote");
        wanted.put("sessionId", track.line());
        wanted.put("trackName", track.name());
        if (track.layer() != null)
            wanted.put(
                    "simulcast",
                    Map.of(
                            "preferredRid",
                            RIDS.get(track.layer()),
                            // Only the better one may give way to a slow network by itself.
                            "priorityOrdering",
                            track.layer() == Layer.HIGH ? "asciibetical" : "none",
                            "ridNotAvailable",
                            "asciibetical"));
        return wanted;
    }

    private static List<Map<String, String>> places(Collection<String> mids) {
        return mids.stream().map(mid -> Map.of("mid", mid)).toList();
    }

    private static Map<String, String> description(String type, String sdp) {
        return Map.of("type", type, "sdp", sdp);
    }

    private static String sdp(JsonNode answer) {
        String sdp = answer.at("/sessionDescription/sdp").asString("");
        if (sdp.isBlank()) throw new VideoUnavailableException("MALFORMED_ANSWER");
        return sdp;
    }

    private static String path(String line, String action) {
        return "/sessions/" + line + "/" + action;
    }

    private JsonNode post(String path, Object body) {
        return app(HttpMethod.POST, path, body);
    }

    private JsonNode put(String path, Object body) {
        return app(HttpMethod.PUT, path, body);
    }

    private JsonNode app(HttpMethod method, String path, Object body) {
        if (!available()) throw new VideoUnavailableException("NOT_CONFIGURED");
        return send(
                method,
                properties.baseUrl() + "/apps/" + properties.appId() + path,
                properties.appToken(),
                body);
    }

    private JsonNode send(HttpMethod method, String url, String token, Object body) {
        try {
            var request =
                    client.method(method)
                            .uri(url)
                            .headers(headers -> headers.setBearerAuth(token))
                            .accept(MediaType.APPLICATION_JSON);
            if (body != null) request.contentType(MediaType.APPLICATION_JSON).body(body);
            return request.exchange(
                    (req, res) -> read(res.getStatusCode().value(), res.getBody().readAllBytes()));
        } catch (VideoUnavailableException e) {
            throw e;
        } catch (RuntimeException e) {
            // The type only: a message could quote the address or what was sent.
            throw new VideoUnavailableException(e.getClass().getSimpleName());
        }
    }

    private JsonNode read(int status, byte[] body) {
        JsonNode answer = null;
        try {
            answer = mapper.readTree(body);
        } catch (JacksonException e) {
            // Not from the API itself, for example a proxy's page.
        }
        if (GONE.contains(status)) throw new VideoUnavailableException("GONE");
        if (status / 100 != 2)
            throw new VideoUnavailableException(
                    answer == null || code(answer) == null ? "HTTP_" + status : code(answer));
        if (answer == null) throw new VideoUnavailableException("MALFORMED_ANSWER");
        refuseError(answer);
        return answer;
    }

    private static void refuseError(JsonNode answer) {
        String code = code(answer);
        if (code != null) throw new VideoUnavailableException(code);
    }

    /** Never the description: it may quote names of lines and tracks. */
    private static String code(JsonNode answer) {
        String code = answer.path("errorCode").asString("");
        if (code.isBlank()) return null;
        return CODE.matcher(code).matches() ? code : "UNKNOWN";
    }
}
