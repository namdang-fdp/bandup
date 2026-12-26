package com.bandup.modules.content.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

class CoverTest extends CatalogApiTestBase {
    private String picture(String text) throws IOException {
        return upload("reviewer", "COVER", "image/png", text);
    }

    private ObjectNode listening() throws IOException {
        var request =
                withMedia(
                        json(
                                TestFixtures.toRequest(
                                        TestFixtures.vstep(TestKind.SKILL, Skill.LISTENING))));
        for (var section : request.path("sections"))
            ((ObjectNode) section).putObject("content").put("transcript", "Good morning.");
        return request;
    }

    private static String shown(JsonNode test) throws IOException {
        return ObjectStorageTest.get(test.path("coverUrl").asString()).text();
    }

    private JsonNode first(String user, String path) {
        return api.send("GET", path, user, null).data().get(0);
    }

    @Test
    void aTestShowsTheCoverOfItsFirstPartWithOne() throws IOException {
        var request = listening();
        attach(request.at("/sections/2"), "COVER", picture("third"));
        attach(request.at("/sections/1"), "COVER", picture("second"));
        String id = stored(request, "PUBLISHED");

        assertThat(shown(first("learner", "/tests"))).isEqualTo("second");
        assertThat(shown(api.send("GET", "/tests/" + id, "learner", null).data()))
                .isEqualTo("second");
        assertThat(shown(first("reviewer", TESTS))).isEqualTo("second");
        assertThat(shown(first("reviewer", ADMIN_TESTS))).isEqualTo("second");
        // It must not stand between the questions.
        assertThat(paper(id).toString()).contains("AUDIO").doesNotContain("COVER", "cover");

        var parts =
                jdbc.queryForList(
                        "SELECT id FROM content.section WHERE test_id = ?::uuid ORDER BY order_index",
                        UUID.class,
                        id);
        var posters = content.clipPosters(parts);
        assertThat(posters).containsOnlyKeys(parts.get(1), parts.get(2));
        assertThat(ObjectStorageTest.get(posters.get(parts.get(2))).text()).isEqualTo("third");
        var test = UUID.fromString(id);
        assertThat(content.clipMedia(test, parts.get(0)).posterUrl()).isNull();
        assertThat(ObjectStorageTest.get(content.clipMedia(test, parts.get(1)).posterUrl()).text())
                .isEqualTo("second");

        jdbc.update("UPDATE content.test SET status = 'ARCHIVED'");
        assertThat(content.clipPosters(parts)).isEmpty();
    }

    @Test
    void aGroupWithItsOwnRecordingShowsTheCoverOfItsPart() throws IOException {
        var request =
                json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.LISTENING)));
        attach(request.at("/sections/0"), "COVER", picture("part"));
        stored(request, "PUBLISHED");
        var group =
                jdbc.queryForObject(
                        "SELECT min(id::text)::uuid FROM content.question_group", UUID.class);
        assertThat(content.clipPosters(List.of(group))).containsOnlyKeys(group);
    }

    @Test
    void aTestWithoutACoverSaysSo() throws IOException {
        stored(listening(), "PUBLISHED");
        for (var test : List.of(first("learner", "/tests"), first("reviewer", TESTS)))
            assertThat(test.path("coverUrl").isNull()).isTrue();
    }

    @Test
    void onlyAPartHasACoverAndOnlyOne() throws IOException {
        for (String place : List.of("/sections/0/groups/0", "/sections/0/groups/0/questions/0")) {
            var request = listening();
            attach(request.at(place), "COVER", picture("wrong place"));
            assertThat(api.send("POST", TESTS, "reviewer", request.toString()).status())
                    .as(place)
                    .isEqualTo(400);
        }
        var twice = listening();
        attach(twice.at("/sections/0"), "COVER", picture("one"));
        attach(twice.at("/sections/0"), "COVER", picture("two"));
        assertThat(api.send("POST", TESTS, "reviewer", twice.toString()).status()).isEqualTo(400);
        assertThat(count("media_asset")).isZero();
        assertThat(
                        api.send(
                                        "POST",
                                        TESTS + "/uploads",
                                        "reviewer",
                                        "{\"kind\":\"COVER\",\"contentType\":\"image/svg+xml\"}")
                                .status())
                .isEqualTo(400);
    }

    @Test
    void aRevisionKeepsTheCoverAndCannotTakeItFromThePublishedTest() throws IOException {
        var request = listening();
        attach(request.at("/sections/0"), "COVER", picture("shared"));
        String id = stored(request, "PUBLISHED");
        var revision = api.send("POST", TESTS + "/" + id + "/revisions", "reviewer", null);
        assertThat(revision.status()).as(revision.body().toString()).isEqualTo(201);
        assertThat(revision.data().at("/sections/0/media").toString()).contains("COVER");

        assertThat(put(revision.data().path("id").asString(), listening()).status()).isEqualTo(200);
        assertThat(shown(first("learner", "/tests"))).isEqualTo("shared");
    }

    @Test
    void savingADraftAgainReplacesItsCover() throws IOException {
        var before = listening();
        attach(before.at("/sections/0"), "COVER", picture("before"));
        String id = stored(before, "DRAFT");
        var after = listening();
        attach(after.at("/sections/0"), "COVER", picture("after"));
        var saved = put(id, after);
        assertThat(saved.status()).as(saved.body().toString()).isEqualTo(200);
        assertThat(shown(first("reviewer", TESTS))).isEqualTo("after");
    }
}
