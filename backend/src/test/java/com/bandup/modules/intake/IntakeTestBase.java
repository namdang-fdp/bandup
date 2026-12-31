package com.bandup.modules.intake;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.CatalogApiTestBase;
import com.bandup.modules.intake.job.PackageJob;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.UUID;

/** Sends packages like a script does: with a token, without cookie, Origin or CSRF pair. */
public abstract class IntakeTestBase extends CatalogApiTestBase {
    protected static final String PACKAGES = "/intake/packages";
    private static final HttpClient HTTP = HttpClient.newHttpClient();

    @Autowired protected PackageJob packageJob;

    @Value("${local.server.port}")
    int port;

    @BeforeEach
    void emptyTheGate() {
        jdbc.update("DELETE FROM intake.package");
    }

    protected String token(String user, boolean bulk) {
        var made =
                api.send(
                        "POST",
                        "/account/tokens",
                        user,
                        "{\"name\":\"" + user + " script\",\"bulk\":" + bulk + "}");
        assertThat(made.status()).as(made.body().toString()).isEqualTo(201);
        return made.data().path("token").asString();
    }

    protected String bulkToken() {
        grant("admin", "ADMIN");
        return token("admin", true);
    }

    protected Reply call(String method, String path, String token, String json) {
        var request =
                HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + path))
                        .method(
                                method,
                                json == null
                                        ? HttpRequest.BodyPublishers.noBody()
                                        : HttpRequest.BodyPublishers.ofString(json))
                        .header("Authorization", "Bearer " + token)
                        .header("Content-Type", "application/json");
        try {
            var response = HTTP.send(request.build(), HttpResponse.BodyHandlers.ofString());
            return new Reply(response.statusCode(), JSON.readTree(response.body()));
        } catch (IOException | InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }

    protected static ObjectNode packageOf(String type, String senderRef) {
        var request =
                JSON.createObjectNode()
                        .put("type", type)
                        .put("title", "Package " + senderRef)
                        .put("senderRef", senderRef);
        request.putArray("items");
        return request;
    }

    protected static ObjectNode submitted(ObjectNode request) {
        request.put("submit", true);
        request.putObject("source").put("kind", "BOOK").put("name", "A book");
        return request;
    }

    protected static ObjectNode with(ObjectNode request, String ref, JsonNode data) {
        ((ArrayNode) request.path("items")).addObject().put("ref", ref).set("data", data);
        return request;
    }

    /** Sends the package and returns it once every item is done. */
    protected JsonNode sent(String token, JsonNode request) {
        var reply = call("POST", PACKAGES, token, request.toString());
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(202);
        String id = reply.data().path("id").asString();
        takeIn(id);
        return done(token, id);
    }

    /** Runs the job here as well as in the queue; two at once must do no harm. */
    protected void takeIn(String id) {
        try {
            packageJob.run(UUID.fromString(id));
        } catch (DataIntegrityViolationException e) {
            // The queue made the same item a moment earlier, and finishes the package.
        }
    }

    protected JsonNode done(String token, String id) {
        return await().atMost(Duration.ofSeconds(60))
                .pollInterval(Duration.ofMillis(200))
                .until(
                        () -> call("GET", PACKAGES + "/" + id, token, null).data(),
                        found ->
                                found.path("processing").isBoolean()
                                        && !found.path("processing").asBoolean());
    }

    protected static JsonNode item(JsonNode sent, String ref) {
        return sent.path("items")
                .valueStream()
                .filter(item -> item.path("ref").asString().equals(ref))
                .findFirst()
                .orElseThrow();
    }

    protected static String finding(JsonNode item) {
        return item.at("/findings/0/code").asString("");
    }
}
