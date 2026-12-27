package com.bandup.modules.intake;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.UUID;

/** What an AI gets from the MCP endpoint, over HTTP as it calls it. */
class IntakeToolsTest extends McpTestBase {
    private static ObjectNode deck(String ref, String title) {
        var deck = JSON.createObjectNode().put("title", title);
        deck.putArray("items").addObject().put("term", "oak").put("meaningVi", "cây sồi");
        return with(packageOf("DECK", ref), "one", deck);
    }

    @Test
    void toolsWithSchemas() {
        var tools = result(token("learner", false), rpc("tools/list")).path("tools");
        assertThat(tools.valueStream().map(tool -> tool.path("name").asString()))
                .containsExactlyInAnyOrder(
                        "list_types",
                        "describe_type",
                        "check_package",
                        "send_package",
                        "read_package",
                        "list_packages",
                        "prepare_upload",
                        "get_item",
                        "update_item",
                        "delete_draft",
                        "append_cards",
                        "lookup_terms");
        for (var tool : tools)
            if (tool.path("name").asString().equals("send_package")) {
                assertThat(tool.at("/inputSchema/required").toString())
                        .contains("type", "title", "senderRef")
                        .doesNotContain("submit", "source", "items", "content");
                assertThat(tool.at("/inputSchema/properties/content/type"))
                        .hasToString("\"string\"");
                assertThat(tool.at("/inputSchema/properties/items/items/properties/data/type"))
                        .hasToString("\"object\"");
            }
    }

    @Test
    void argumentsOfTheWrongKindSayNothingAboutTheCode() {
        String token = token("learner", false);
        var request = JSON.createObjectNode().put("type", "DECK").put("items", "one");
        assertThat(refused(token, "check_package", request))
                .containsIgnoringCase("items")
                .doesNotContain("com.bandup", "tools.jackson", "java.");
        request.putArray("items").addObject().put("ref", "one").put("data", "words");
        assertThat(refused(token, "check_package", request))
                .doesNotContain("com.bandup", "tools.jackson", "java.");
    }

    @Test
    void sendsADeckAndReadsWhatBecameOfIt() {
        String token = token("learner", false);
        var none = JSON.createObjectNode();
        assertThat(used(token, "list_types", none).toString()).contains("\"DECK\"");
        var type = used(token, "describe_type", none.deepCopy().put("type", "DECK"));
        assertThat(type.at("/example/title").asString()).isNotEmpty();
        var checked = used(token, "check_package", deck("a", "Trees"));
        assertThat(checked.at("/items/0/accepted").asBoolean()).isTrue();

        var sent = used(token, "send_package", deck("a", "Trees"));
        String id = sent.path("id").asString();
        assertThat(sent.path("url").asString()).endsWith("/my/packages/" + id);
        packageJob.run(UUID.fromString(id));
        done(token, id);
        var read = used(token, "read_package", none.deepCopy().put("id", id));
        assertThat(read.at("/items/0/content/state").asString()).isEqualTo("DRAFT");

        String other = token("learner2", false);
        for (String unknown : new String[] {id, "not an id"})
            assertThat(refused(other, "read_package", none.deepCopy().put("id", unknown)))
                    .startsWith("NOT_FOUND");
    }

    @Test
    void takesTheItemsAsText() {
        String token = token("learner", false);
        var request = deck("a", "Trees");
        var id = used(token, "send_package", request).path("id").asString();
        var text = request.deepCopy();
        text.put("content", "\uFEFF" + request.path("items")).remove("items");
        assertThat(used(token, "check_package", text).at("/items/0/accepted").asBoolean()).isTrue();
        assertThat(used(token, "send_package", text).path("id").asString())
                .as("the same package")
                .isEqualTo(id);

        assertThat(
                        refused(
                                token,
                                "check_package",
                                text.deepCopy().put("content", "[\n{\"ref\":}]")))
                .startsWith("INVALID_REQUEST")
                .contains("line 2")
                .doesNotContain("tools.jackson");
        assertThat(refused(token, "check_package", text.deepCopy().put("content", "{\"a\":1}")))
                .startsWith("INVALID_REQUEST")
                .contains("items")
                .doesNotContain("com.bandup", "java.");
        assertThat(refused(token, "check_package", text.deepCopy().put("content", " ")))
                .contains("either items or content");
        assertThat(refused(token, "check_package", request.deepCopy().put("content", "[]")))
                .contains("either items or content");
    }

    @Test
    void sendsNotesForThePersonWhoReviews() {
        String token = token("learner", false);
        var request = deck("a", "Trees");
        var notes = ((ObjectNode) request.at("/items/0")).putArray("notes");
        notes.addObject().put("text", "The page was cut off");
        var id = used(token, "send_package", request).path("id").asString();
        packageJob.run(UUID.fromString(id));
        var finding = done(token, id).at("/items/0/findings/0");
        assertThat(finding.path("code").asString()).isEqualTo("SENDER_NOTE");
        assertThat(finding.path("text").asString()).isEqualTo("The page was cut off");
        notes.addObject().put("text", "");
        assertThat(refused(token, "check_package", request)).contains("items[0].notes[1].text");
    }

    @Test
    void listsOwnPackages() {
        String token = token("learner", false);
        var none = JSON.createObjectNode();
        assertThat(used(token, "list_packages", none).path("packages")).isEmpty();
        String id = used(token, "send_package", deck("a", "Trees")).path("id").asString();
        used(token, "send_package", deck("b", "Birds"));
        packageJob.run(UUID.fromString(id));
        done(token, id);

        var all = used(token, "list_packages", none.deepCopy().put("type", "").put("page", 0));
        assertThat(all.path("total").asInt()).isEqualTo(2);
        assertThat(all.at("/packages/0/senderRef").asString()).as("newest first").isEqualTo("b");
        var one = used(token, "list_packages", none.deepCopy().put("senderRef", "a"));
        assertThat(one.path("packages")).hasSize(1);
        assertThat(one.at("/packages/0/url").asString()).endsWith("/my/packages/" + id);
        assertThat(one.at("/packages/0/drafts").asInt()).isEqualTo(1);

        assertThat(used(token("learner2", false), "list_packages", none).path("total").asInt())
                .isZero();
        assertThat(refused(token, "list_packages", none.deepCopy().put("page", -1)))
                .startsWith("INVALID_REQUEST");
    }

    @Test
    void preparesAnUploadThatATestCanUse() throws IOException {
        String token = token("learner", false);
        var asked = JSON.createObjectNode().put("type", "TEST").put("kind", "AUDIO");
        assertThat(refused(token, "prepare_upload", asked.deepCopy().put("contentType", "")))
                .startsWith("INVALID_REQUEST")
                .contains("contentType");
        assertThat(
                        refused(
                                token,
                                "prepare_upload",
                                asked.deepCopy().put("contentType", "text/html")))
                .doesNotContain("java.", "INTERNAL_ERROR");
        var form = used(token, "prepare_upload", asked.deepCopy().put("contentType", "audio/mpeg"));
        String key = send(form, "sound");
        var test = json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.LISTENING)));
        attach(test.at("/sections/0"), "AUDIO", key);
        var item = item(sent(token, with(packageOf("TEST", "a"), "one", test)), "one");
        assertThat(item.path("findings")).isEmpty();
        assertThat(item.path("state").asString()).isEqualTo("CREATED");
    }

    @Test
    void refusalsSayWhatToRepair() {
        String token = token("learner", false);
        var broken = deck("a", "Trees");
        ((ObjectNode) broken.at("/items/0/data/items/0")).put("meaningVi", "");
        var checked = used(token, "check_package", broken).at("/items/0");
        assertThat(checked.path("accepted").asBoolean()).isFalse();
        assertThat(checked.at("/findings/0/text").asString()).startsWith("items[0].meaningVi");

        assertThat(refused(token, "send_package", deck("", "Trees")))
                .startsWith("INVALID_REQUEST")
                .contains("senderRef");
        assertThat(refused(token, "send_package", deck("a", "Trees").put("submit", true)))
                .startsWith("SOURCE_REQUIRED");
        var odd = deck("a", "Trees");
        odd.putObject("source").put("kind", "MAGAZINE").put("name", "X");
        assertThat(refused(token, "send_package", odd))
                .startsWith("INVALID_REQUEST")
                .contains("BOOK")
                .doesNotContain("Exception");
        var ideas = packageOf("IDEA_QUESTION", "a");
        with(ideas, "one", JSON.createObjectNode());
        assertThat(refused(token, "check_package", ideas)).startsWith("BULK_TOKEN_REQUIRED");
    }

    @Test
    void onlyATokenOpensIt() {
        assertThat(post("/mcp", null, rpc("tools/list")).statusCode()).isEqualTo(401);
        assertThat(post("/mcp", "bup_" + "a".repeat(43), rpc("tools/list")).statusCode())
                .isEqualTo(401);
        Reply session = api.send("POST", "/mcp", "learner", rpc("tools/list").toString());
        assertThat(session.status()).isEqualTo(401);
        String token = token("learner", false);
        for (String path : new String[] {"/mcp/tools", "/mcps", "/decks"})
            assertThat(post(path, token, rpc("tools/list")).statusCode()).as(path).isEqualTo(401);
    }
}
