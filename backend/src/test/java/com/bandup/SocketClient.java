package com.bandup;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.net.http.WebSocketHandshakeException;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

/** A browser tab as the server sees it: one socket that keeps every frame it got. */
public final class SocketClient implements WebSocket.Listener, AutoCloseable {
    private static final HttpClient HTTP = HttpClient.newHttpClient();
    private static final JsonMapper JSON = JsonMapper.shared();
    private static final Duration PATIENCE = Duration.ofSeconds(8);

    private final List<JsonNode> frames = new CopyOnWriteArrayList<>();
    private final StringBuilder partial = new StringBuilder();
    private final CompletableFuture<Integer> closed = new CompletableFuture<>();
    private CompletableFuture<?> sent = CompletableFuture.completedFuture(null);
    private WebSocket socket;
    private volatile boolean answering = true;
    private volatile boolean active = true;

    /** Null leaves the header out. */
    public static SocketClient open(int port, String origin, String cookie) {
        var client = new SocketClient();
        var builder = HTTP.newWebSocketBuilder();
        if (origin != null) builder.header("Origin", origin);
        if (cookie != null) builder.header("Cookie", "bandup.session_token=" + cookie);
        client.socket =
                builder.buildAsync(URI.create("ws://localhost:" + port + "/api/v1/socket"), client)
                        .join();
        return client;
    }

    /** The status the server refused the handshake with. */
    public static int refused(int port, String origin, String cookie) {
        try (var socket = open(port, origin, cookie)) {
            throw new AssertionError("The server accepted the socket");
        } catch (CompletionException e) {
            return ((WebSocketHandshakeException) e.getCause()).getResponse().statusCode();
        }
    }

    @Override
    public CompletionStage<?> onText(WebSocket socket, CharSequence data, boolean last) {
        partial.append(data);
        if (last) {
            var frame = JSON.readTree(partial.toString());
            partial.setLength(0);
            frames.add(frame);
            if (answering && frame.path("type").asString().equals("beat"))
                queue(socket, "{\"type\":\"beat\",\"active\":" + active + "}");
        }
        socket.request(1);
        return null;
    }

    @Override
    public CompletionStage<?> onClose(WebSocket socket, int status, String reason) {
        closed.complete(status);
        return null;
    }

    @Override
    public void onError(WebSocket socket, Throwable error) {
        closed.complete(1006);
    }

    public SocketClient send(String json) {
        queue(socket, json).join();
        return this;
    }

    /** The JDK refuses a frame while another one is on its way. */
    private synchronized CompletableFuture<?> queue(WebSocket socket, String json) {
        sent = sent.handle((done, error) -> null).thenCompose(v -> socket.sendText(json, true));
        return sent;
    }

    /** Stops answering, like a laptop that went to sleep. */
    public SocketClient mute() {
        answering = false;
        return this;
    }

    /** The tab stays open but nobody touches it. */
    public SocketClient idle() {
        active = false;
        return this;
    }

    public SocketClient join(String topic) {
        return send("{\"type\":\"join\",\"topic\":\"" + topic + "\"}");
    }

    public List<JsonNode> frames(String type) {
        return frames.stream().filter(f -> f.path("type").asString().equals(type)).toList();
    }

    public void forget() {
        frames.clear();
    }

    public JsonNode await(String type) {
        return await(type, frame -> true);
    }

    public JsonNode await(String type, Predicate<JsonNode> matches) {
        long until = System.nanoTime() + PATIENCE.toNanos();
        while (System.nanoTime() < until) {
            for (var frame : frames(type)) if (matches.test(frame)) return frame;
            pause(10);
        }
        throw new AssertionError("No " + type + " in " + frames);
    }

    public int awaitClose() {
        return closed.orTimeout(PATIENCE.toMillis(), TimeUnit.MILLISECONDS).join();
    }

    public boolean isOpen() {
        return !closed.isDone();
    }

    /** Vanishes without a word, like a phone that loses its network. */
    public void drop() {
        socket.abort();
    }

    @Override
    public void close() {
        if (isOpen()) socket.sendClose(WebSocket.NORMAL_CLOSURE, "");
    }

    public static void pause(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }
}
