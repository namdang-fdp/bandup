package com.bandup.modules.content.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.List;

class TestOwnershipTest extends CatalogApiTestBase {
    private static final String FORM = "{\"kind\":\"AUDIO\",\"contentType\":\"audio/mpeg\"}";

    private static ObjectNode reading() {
        return json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.READING)));
    }

    private String written(String user, ObjectNode request) {
        var reply = api.send("POST", TESTS, user, request.toString());
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return reply.data().path("id").asString();
    }

    private void status(String id, String status) {
        jdbc.update(
                "UPDATE content.test SET status = ?, published_at = now() WHERE id = ?::uuid",
                status,
                id);
    }

    private static List<String> ids(Reply reply) {
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data().valueStream().map(t -> t.path("id").asString()).toList();
    }

    private Reply get(String path, String user) {
        return api.send("GET", path, user, null);
    }

    @Test
    void learnersWriteTheirOwnTests() {
        String body = reading().toString();
        String id = written("learner", reading());
        forbidWriting("outsider");
        for (String[] call :
                new String[][] {
                    {"GET", TESTS, null, "200"},
                    {"POST", TESTS + "/uploads", FORM, "200"},
                    {"POST", TESTS, body, "201"},
                    {"GET", TESTS + "/" + id, null, "200"},
                    {"PUT", version(id, 0), body, "200"},
                    {"POST", TESTS + "/" + id + "/revisions", null, "409"}
                }) {
            String as = call[0] + " " + call[1];
            assertThat(api.send(call[0], call[1], null, call[2]).status()).as(as).isEqualTo(401);
            assertThat(api.send(call[0], call[1], "outsider", call[2]).status())
                    .as(as)
                    .isEqualTo(403);
            assertThat(api.send(call[0], call[1], "learner", call[2]).status())
                    .as(as)
                    .isEqualTo(Integer.parseInt(call[3]));
        }
        assertThat(ids(get(TESTS, "learner"))).hasSize(2).contains(id);
    }

    @Test
    void draftsArePrivate() {
        String id = written("learner", reading());
        grant("admin", "ADMIN");
        for (String other : List.of("learner2", "reviewer", "admin")) {
            for (String[] call :
                    new String[][] {
                        {"GET", "", null},
                        {"PUT", "?editVersion=0", reading().put("title", "Stolen").toString()},
                        {"POST", "/revisions", null}
                    }) {
                var reply = api.send(call[0], TESTS + "/" + id + call[1], other, call[2]);
                assertThat(reply.status()).as(other + " " + call[0]).isEqualTo(404);
                assertThat(reply)
                        .isEqualTo(
                                api.send(
                                        call[0],
                                        TESTS + "/" + unknownId() + call[1],
                                        other,
                                        call[2]));
            }
            assertThat(ids(get(TESTS, other))).isEmpty();
        }
        assertThat(get(ADMIN_TESTS + "/" + id, "reviewer"))
                .isEqualTo(get(ADMIN_TESTS + "/" + unknownId(), "reviewer"));
        assertThat(
                        api.send("POST", ADMIN_TESTS + "/" + id + "/revisions", "reviewer", null)
                                .status())
                .isEqualTo(404);
        assertThat(ids(get(ADMIN_TESTS, "reviewer"))).isEmpty();
        assertThat(ids(get(ADMIN_TESTS + "?status=DRAFT", "reviewer"))).isEmpty();
        assertThat(get(TESTS + "/" + id, "learner").data().path("title").asString())
                .isNotEqualTo("Stolen");
    }

    @Test
    void reviewersReadSubmittedTests() {
        String id = written("learner", reading());
        for (String status : List.of("IN_REVIEW", "PUBLISHED", "ARCHIVED")) {
            status(id, status);
            var test = get(ADMIN_TESTS + "/" + id, "reviewer");
            assertThat(test.status()).as(status).isEqualTo(200);
            assertThat(test.data().findValues("answers").getFirst().isEmpty()).isFalse();
            assertThat(ids(get(ADMIN_TESTS, "reviewer"))).containsExactly(id);
            for (String path : List.of("", "/" + id)) {
                assertThat(get(ADMIN_TESTS + path, null).status()).isEqualTo(401);
                assertThat(get(ADMIN_TESTS + path, "learner").status()).isEqualTo(403);
            }
            assertThat(get(TESTS + "/" + id, "learner2").status()).as(status).isEqualTo(404);
        }
    }

    @Test
    void reviewersSeeAuthors() {
        String learner = userId("learner");
        var full = json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.FULL, null)));
        String id = written("learner", full);
        status(id, "IN_REVIEW");
        var listed = get(ADMIN_TESTS, "reviewer").data();
        assertThat(listed.size()).isEqualTo(1);
        for (var test : List.of(listed.get(0), get(ADMIN_TESTS + "/" + id, "reviewer").data())) {
            assertThat(test.path("createdBy").asString()).isEqualTo(learner);
            assertThat(test.path("createdByName").asString()).isEqualTo("learner");
        }
        assertThat(listed.at("/0/skills").valueStream().map(s -> s.asString()))
                .containsExactly("LISTENING", "READING", "WRITING", "SPEAKING");
    }

    @Test
    void aTestWithoutPartsHasNoSkills() {
        var request = reading();
        request.putArray("sections");
        written("learner", request);
        assertThat(get(TESTS, "learner").data().at("/0/skills").isArray()).isTrue();
        assertThat(get(TESTS, "learner").data().at("/0/skills").isEmpty()).isTrue();
    }

    @Test
    void revisionsKeepAnswersPrivate() {
        String id = written("learner", reading());
        status(id, "PUBLISHED");
        assertThat(api.send("POST", TESTS + "/" + id + "/revisions", "learner2", null).status())
                .isEqualTo(404);
        String route = ADMIN_TESTS + "/" + id + "/revisions";
        assertThat(api.send("POST", route, null, null).status()).isEqualTo(401);
        assertThat(api.send("POST", route, "learner", null).status()).isEqualTo(403);
        var copy = api.send("POST", route, "reviewer", null);
        assertThat(copy.status()).isEqualTo(201);
        String copyId = copy.data().path("id").asString();
        var mine = get(TESTS, "reviewer").data();
        assertThat(mine.size()).isEqualTo(1);
        assertThat(mine.at("/0/id").asString()).isEqualTo(copyId);
        assertThat(mine.at("/0/createdBy").asString()).isEqualTo(userId("reviewer"));
        assertThat(mine.at("/0/derivedFromTestId").asString()).isEqualTo(id);
        assertThat(get(TESTS + "/" + copyId, "learner").status()).isEqualTo(404);
        assertThat(api.send("POST", TESTS + "/" + id + "/revisions", "learner", null).status())
                .isEqualTo(201);
    }

    @Test
    void filtersAndPaginates() {
        var ielts = json(TestFixtures.toRequest(TestFixtures.ielts(TestKind.PART, Skill.READING)));
        var all = new ArrayList<String>();
        all.addFirst(written("learner", reading().put("title", "Đề 100% mới")));
        all.addFirst(written("learner", reading().put("title", "Đề 1000 câu")));
        all.addFirst(written("learner", ielts.put("title", "Bài đọc hiểu")));
        for (String id : all) status(id, "IN_REVIEW");
        status(all.getFirst(), "PUBLISHED");
        for (String[] list : new String[][] {{TESTS, "learner"}, {ADMIN_TESTS, "reviewer"}}) {
            String path = list[0], user = list[1];
            assertThat(ids(get(path, user))).isEqualTo(all);
            assertThat(ids(get(path + "?status=IN_REVIEW", user)))
                    .containsExactly(all.get(1), all.get(2));
            assertThat(ids(get(path + "?examCode=IELTS&status=PUBLISHED", user)))
                    .containsExactly(all.get(0));
            assertThat(ids(get(path + "?examCode=IELTS&status=IN_REVIEW", user))).isEmpty();
            assertThat(ids(get(path + "?title=100%25", user))).containsExactly(all.get(2));
            assertThat(ids(get(path + "?title=%C4%90%E1%BB%8CC", user)))
                    .containsExactly(all.get(0));
            var second = get(path + "?page=1&size=2", user);
            assertThat(ids(second)).containsExactly(all.get(2));
            assertThat(second.body().at("/meta/total").asInt()).isEqualTo(3);
            for (String bad : List.of("size=101", "size=0", "page=-1", "status=GONE"))
                assertThat(get(path + "?" + bad, user).status()).as(bad).isEqualTo(400);
        }
    }
}
