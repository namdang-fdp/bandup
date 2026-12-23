package com.bandup;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

/** Calls the running application like the browser does: session cookie, Origin and CSRF pair. */
public record ApiClient(int port) {
    public static final String ORIGIN = "http://localhost:3000";
    private static final HttpClient HTTP = HttpClient.newHttpClient();
    private static final JsonMapper JSON = JsonMapper.shared();

    public record Reply(int status, JsonNode body) {
        public JsonNode data() {
            return body.path("data");
        }

        public String error() {
            return body.at("/error/code").asString("");
        }
    }

    public Reply send(String method, String path, String cookie, String json) {
        return send(method, path, cookie, json, ORIGIN, "fixture");
    }

    public Reply send(
            String method, String path, String cookie, String json, String origin, String csrf) {
        var request =
                HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + path))
                        .method(
                                method,
                                json == null
                                        ? HttpRequest.BodyPublishers.noBody()
                                        : HttpRequest.BodyPublishers.ofString(json))
                        .header("Origin", origin)
                        .header("Content-Type", "application/json");
        String session = cookie == null ? "" : "bandup.session_token=" + cookie + "; ";
        request.header("Cookie", session + "XSRF-TOKEN=fixture");
        if (csrf != null) request.header("X-XSRF-TOKEN", csrf);
        try {
            var response = HTTP.send(request.build(), HttpResponse.BodyHandlers.ofString());
            return new Reply(response.statusCode(), JSON.readTree(response.body()));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
