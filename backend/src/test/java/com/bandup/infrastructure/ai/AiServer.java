package com.bandup.infrastructure.ai;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.function.Function;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

/** Stands in for ai-service over real HTTP. Its ledger is empty. */
public final class AiServer {
    public static final String KEY = "fixture-ai-key";
    private static final JsonMapper JSON = JsonMapper.shared();

    public record Call(String path, String authorization, JsonNode body) {}

    public record Reply(int status, String body) {}

    private final HttpServer server;

    /** Requests in order. */
    public final List<Call> calls = new CopyOnWriteArrayList<>();

    /** The rows of the ledger about this month, as JSON. */
    public volatile String usage;

    /** Runs while the caller waits. */
    public volatile Function<Call, Reply> answer;

    public AiServer() {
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
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    public void reset() {
        calls.clear();
        usage = "[]";
        answer = call -> error(503, "AI_UNAVAILABLE");
    }

    public void stop() {
        server.stop(0);
    }

    public static Reply ok(Object result) {
        var data =
                Map.of(
                        "requestId", "ignored",
                        "provider", "foundry",
                        "model", "gpt-5.4-mini",
                        "result", result);
        return new Reply(200, JSON.writeValueAsString(Map.of("success", true, "data", data)));
    }

    public static Reply error(int status, String code) {
        var error = Map.of("code", code, "message", "secret-in-an-error");
        return new Reply(status, JSON.writeValueAsString(Map.of("success", false, "error", error)));
    }

    private void handle(HttpExchange ex) throws IOException {
        try (ex) {
            var call =
                    new Call(
                            ex.getRequestURI().getPath(),
                            ex.getRequestHeaders().getFirst("Authorization"),
                            JSON.readTree(ex.getRequestBody().readAllBytes()));
            // The gates read the ledger whenever they like, so nobody counts these.
            boolean ledger = call.path().equals("/internal/v1/usage");
            if (!ledger) calls.add(call);
            var reply =
                    ledger
                            ? new Reply(200, "{\"success\":true,\"data\":" + usage + "}")
                            : answer.apply(call);
            byte[] bytes = reply.body().getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(reply.status(), bytes.length);
            ex.getResponseBody().write(bytes);
        }
    }
}
