package com.bandup.modules.content.importing;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.CatalogApiTestBase;
import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

class TestImportTest extends CatalogApiTestBase {
    private static final String IMPORT = TESTS + "/import";

    private static ObjectNode reading() {
        return json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.READING)));
    }

    private Reply send(String user, JsonNode file) {
        return api.send("POST", IMPORT, user, file.toString());
    }

    /** Imports and expects a new test, or the one that is already there. */
    private String imported(String user, JsonNode file, boolean created) {
        var reply = send(user, file);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        assertThat(reply.data().path("created").asBoolean()).isEqualTo(created);
        return reply.data().at("/test/id").asString();
    }

    private static JsonNode reversed(JsonNode node) {
        if (node instanceof ArrayNode array) {
            var copy = JSON.createArrayNode();
            array.forEach(item -> copy.add(reversed(item)));
            return copy;
        }
        if (!(node instanceof ObjectNode object)) return node;
        var names = new ArrayList<>(object.propertyNames());
        Collections.reverse(names);
        var copy = JSON.createObjectNode();
        names.forEach(name -> copy.set(name, reversed(object.get(name))));
        return copy;
    }

    @Test
    void needsAnAccount() {
        assertThat(send(null, reading()).status()).isEqualTo(401);
        forbidWriting("outsider");
        assertThat(send("outsider", reading()).status()).isEqualTo(403);
        assertThat(send("learner", reading()).status()).isEqualTo(200);
    }

    @Test
    void importsADraft() {
        for (var test :
                List.of(
                        TestFixtures.vstep(TestKind.FULL, null),
                        TestFixtures.ielts(TestKind.FULL, null))) {
            var file =
                    json(TestFixtures.toRequest(test)).put("sourceRef", "file " + test.getTitle());
            file.put("title", "Imported " + test.getExamCode());
            String id = imported("learner", file, true);
            var saved = api.send("GET", TESTS + "/" + id, "learner", null).data();
            assertThat(saved.path("status").asString()).isEqualTo("DRAFT");
            assertThat(saved.path("title")).isEqualTo(file.path("title"));
            assertThat(saved.path("sourceType")).isEqualTo(file.path("sourceType"));
            assertThat(saved.path("sourceRef")).isEqualTo(file.path("sourceRef"));
            assertThat(saved.path("sections").size()).isEqualTo(12);
            assertThat(
                            jdbc.queryForObject(
                                    "SELECT count(*) FROM content.import_job WHERE status = 'COMPLETED'"
                                            + " AND test_id = ?::uuid AND requested_by = ?::uuid"
                                            + " AND source_type = ? AND source_ref = ?",
                                    Integer.class,
                                    id,
                                    userId("learner"),
                                    file.path("sourceType").asString(),
                                    file.path("sourceRef").asString()))
                    .isEqualTo(1);
        }
    }

    @Test
    void importingAgainReturnsTheSameTest() {
        String id = imported("learner", reading(), true);
        assertThat(imported("learner", reading(), false)).isEqualTo(id);
        String shuffled = reversed(reading()).toPrettyString();
        assertThat(shuffled).isNotEqualTo(reading().toPrettyString());
        var reply = api.send("POST", IMPORT, "learner", shuffled);
        assertThat(reply.data().path("created").asBoolean()).isFalse();
        assertThat(reply.data().at("/test/id").asString()).isEqualTo(id);
        assertThat(count("test")).isEqualTo(1);
        assertThat(count("import_job")).isEqualTo(1);
    }

    @Test
    void authorsDoNotShareImports() {
        String id = imported("learner", reading(), true);
        assertThat(imported("learner2", reading(), true)).isNotEqualTo(id);
    }

    @Test
    void keepsLaterEdits() {
        String id = imported("learner", reading(), true);
        String edited = reading().put("title", "Edited later").toString();
        assertThat(api.send("PUT", version(id, 0), "learner", edited).status()).isEqualTo(200);
        var again = send("learner", reading()).data();
        assertThat(again.path("created").asBoolean()).isFalse();
        assertThat(again.at("/test/title").asString()).isEqualTo("Edited later");
    }

    @Test
    void concurrentImportsCreateOneTest() throws Exception {
        userId("learner");
        try (var pool = Executors.newFixedThreadPool(8)) {
            for (int round = 0; round < 5; round++) {
                var file = reading().put("title", "Round " + round);
                Callable<Reply> call = () -> send("learner", file);
                var replies = pool.invokeAll(Collections.nCopies(8, call));
                int created = 0;
                var ids = new HashSet<String>();
                for (var future : replies) {
                    var reply = future.get();
                    assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
                    if (reply.data().path("created").asBoolean()) created++;
                    ids.add(reply.data().at("/test/id").asString());
                }
                assertThat(created).isEqualTo(1);
                assertThat(ids).hasSize(1);
                assertThat(count("test")).isEqualTo(round + 1);
            }
        }
    }

    @Test
    void importingTwiceAtTheLimitStillFindsTheTest() throws Exception {
        addDrafts("learner", 99);
        Callable<Reply> call = () -> send("learner", reading());
        try (var pool = Executors.newFixedThreadPool(8)) {
            for (var future : pool.invokeAll(Collections.nCopies(8, call)))
                assertThat(future.get().status()).isEqualTo(200);
        }
        assertThat(count("test")).isEqualTo(100);

        var another = reading().put("title", "One more");
        assertThat(send("learner", another).error()).isEqualTo("TOO_MANY_DRAFTS");
        addDrafts("admin", 100);
        grant("admin", "ADMIN");
        assertThat(send("admin", another).status()).isEqualTo(200);
    }

    @Test
    void failureLeavesNothing() {
        jdbc.execute(
                "ALTER TABLE content.import_job ADD CONSTRAINT ck_broken CHECK (false) NOT VALID");
        try {
            assertThat(send("learner", reading()).status()).isEqualTo(500);
            assertThat(count("test")).isZero();
            assertThat(count("question")).isZero();
        } finally {
            jdbc.execute("ALTER TABLE content.import_job DROP CONSTRAINT ck_broken");
        }
        imported("learner", reading(), true);
    }

    @Test
    void deletedDraftCanBeImportedAgain() {
        String id = imported("learner", reading(), true);
        assertThat(api.send("DELETE", TESTS + "/" + id, "learner", null).status()).isEqualTo(200);
        assertThat(imported("learner", reading(), true)).isNotEqualTo(id);
    }

    @Test
    void differentContentIsAnotherTest() {
        String id = imported("learner", reading(), true);
        var other = reading();
        var question = (ObjectNode) other.at("/sections/0/groups/0/questions/0");
        String answer = question.at("/answers/0").asString().equals("A") ? "B" : "A";
        question.putArray("answers").add(answer);
        assertThat(imported("learner", other, true)).isNotEqualTo(id);
    }

    @Test
    void refusesMediaAndMalformedInput() {
        for (String owner :
                List.of(
                        "/sections/0",
                        "/sections/0/groups/0",
                        "/sections/0/groups/0/questions/0")) {
            var file = reading();
            attach(file.at(owner), "IMAGE", "tmp/content-image/x");
            var reply = send("learner", file);
            assertThat(reply.status()).as(owner).isEqualTo(400);
            assertThat(reply.error()).isEqualTo("INVALID_REQUEST");
        }
        var untitled = reading();
        untitled.remove("title");
        assertThat(send("learner", untitled).status()).isEqualTo(400);
        assertThat(api.send("POST", IMPORT, "learner", "{\"title\":").status()).isEqualTo(400);
        assertThat(count("test")).isZero();
    }
}
