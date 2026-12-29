package com.bandup.modules.intake;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.intake.api.IntakeHandler;
import com.bandup.modules.intake.api.dto.IntakeActor;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.UUID;

/** Calls the tools over HTTP, as an AI does. */
public abstract class McpTestBase extends IntakeTestBase {
    private static final HttpClient HTTP = HttpClient.newHttpClient();

    protected HttpResponse<String> post(String path, String token, JsonNode body) {
        var request =
                HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + path))
                        .POST(HttpRequest.BodyPublishers.ofString(body.toString()))
                        .header("Content-Type", "application/json")
                        .header("Accept", "application/json, text/event-stream");
        if (token != null) request.header("Authorization", "Bearer " + token);
        try {
            return HTTP.send(request.build(), HttpResponse.BodyHandlers.ofString());
        } catch (IOException | InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }

    protected static ObjectNode rpc(String method) {
        var body = JSON.createObjectNode().put("jsonrpc", "2.0").put("id", 1).put("method", method);
        body.putObject("params");
        return body;
    }

    protected static ObjectNode call(String tool, JsonNode arguments) {
        var body = rpc("tools/call");
        ((ObjectNode) body.path("params")).put("name", tool).set("arguments", arguments);
        return body;
    }

    protected JsonNode result(String token, ObjectNode body) {
        var reply = post("/mcp", token, body);
        assertThat(reply.statusCode()).as(reply.body()).isEqualTo(200);
        var text = reply.body();
        var json = text.startsWith("{") ? text : text.substring(text.indexOf('{'));
        return JSON.readTree(json).path("result");
    }

    protected JsonNode used(String token, String tool, JsonNode arguments) {
        var result = result(token, call(tool, arguments));
        assertThat(result.path("isError").asBoolean()).as(result.toString()).isFalse();
        return JSON.readTree(result.at("/content/0/text").asString());
    }

    protected String refused(String token, String tool, JsonNode arguments) {
        var result = result(token, call(tool, arguments));
        assertThat(result.path("isError").asBoolean()).as(result.toString()).isTrue();
        return result.at("/content/0/text").asString();
    }

    protected static ObjectNode reading() {
        return json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.READING)));
    }

    protected static ObjectNode id(String id) {
        return JSON.createObjectNode().put("id", id);
    }

    protected String sentOne(String token, ObjectNode request) {
        var item = item(sent(token, request), "one");
        assertThat(item.path("state").asString()).as(item.toString()).isEqualTo("CREATED");
        return item.path("id").asString();
    }

    protected static ObjectNode update(JsonNode read) {
        return id(read.path("id").asString())
                .put("version", read.path("version").asString())
                .set("data", read.path("data").deepCopy());
    }

    protected static UUID revision(IntakeHandler<?> handler, String id) {
        var item = UUID.fromString(id);
        return handler.contents(List.of(item)).get(item).revision();
    }

    protected void publish(IntakeHandler<?> handler, String id) {
        var reviewer = new IntakeActor(UUID.fromString(userId("reviewer2")), false);
        handler.publish(reviewer, UUID.randomUUID(), UUID.fromString(id), revision(handler, id));
    }
}
