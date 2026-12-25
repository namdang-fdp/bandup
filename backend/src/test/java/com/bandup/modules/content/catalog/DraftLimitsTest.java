package com.bandup.modules.content.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

class DraftLimitsTest extends CatalogApiTestBase {
    private static ObjectNode listening() {
        return json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.LISTENING)));
    }

    private Reply create(String user) {
        return api.send("POST", TESTS, user, listening().toString());
    }

    private void status(String id, String status) {
        jdbc.update(
                "UPDATE content.test SET status = ?, published_at = now() WHERE id = ?::uuid",
                status,
                id);
    }

    @Test
    void countsUnfinishedTests() {
        String published = create("learner").data().path("id").asString();
        status(published, "PUBLISHED");
        addDrafts("learner", 98);
        String last = "";
        for (int i = 0; i < 2; i++) {
            var reply = create("learner");
            assertThat(reply.status()).as("test " + i).isEqualTo(201);
            last = reply.data().path("id").asString();
            if (i % 2 == 0) status(last, "IN_REVIEW");
        }
        assertThat(create("learner").status()).isEqualTo(409);
        assertThat(create("learner").error()).isEqualTo("TOO_MANY_DRAFTS");
        String revisions = TESTS + "/" + published + "/revisions";
        assertThat(api.send("POST", revisions, "learner", null).error())
                .isEqualTo("TOO_MANY_DRAFTS");
        assertThat(count("test")).isEqualTo(101);
        assertThat(api.send("PUT", version(last, 0), "learner", listening().toString()).status())
                .as("saving a draft creates nothing")
                .isEqualTo(200);
        assertThat(create("learner2").status()).isEqualTo(201);

        status(last, "PUBLISHED");
        assertThat(api.send("POST", revisions, "learner", null).status()).isEqualTo(201);
    }

    @Test
    void parallelCreationsKeepTheLimit() throws Exception {
        String published = create("learner").data().path("id").asString();
        status(published, "PUBLISHED");
        addDrafts("learner", 99);
        List<Callable<Reply>> calls = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            String file = listening().put("title", "File " + i).toString();
            calls.add(() -> create("learner"));
            calls.add(() -> api.send("POST", TESTS + "/import", "learner", file));
            calls.add(() ->
                    api.send("POST", TESTS + "/" + published + "/revisions", "learner", null));
        }
        int created = 0;
        try (var pool = Executors.newFixedThreadPool(calls.size())) {
            for (var future : pool.invokeAll(calls)) {
                var reply = future.get();
                if (reply.status() == 409) assertThat(reply.error()).isEqualTo("TOO_MANY_DRAFTS");
                else created++;
            }
        }
        assertThat(created).isEqualTo(1);
        assertThat(count("test")).isEqualTo(101);
    }

    @Test
    void onlyAdministratorsHaveNoLimit() {
        for (String user : List.of("admin", "reviewer")) {
            String published = create(user).data().path("id").asString();
            status(published, "PUBLISHED");
            addDrafts(user, 100);
            if (user.equals("admin")) grant(user, "ADMIN");
            int expected = user.equals("admin") ? 201 : 409;
            assertThat(create(user).status()).as(user).isEqualTo(expected);
            for (String tests : List.of(TESTS, ADMIN_TESTS))
                assertThat(
                                api.send("POST", tests + "/" + published + "/revisions", user, null)
                                        .status())
                        .as(user + " " + tests)
                        .isEqualTo(expected);
        }
    }

    @Test
    void limitsTheFilesOfAllUnfinishedTests() throws IOException {
        // Eleven tests share one file of 100 MB, and ten hold one of their own.
        String shared = draft(withMedia(listening())).path("id").asString();
        status(shared, "PUBLISHED");
        for (int i = 0; i < 11; i++)
            assertThat(
                            api.send("POST", TESTS + "/" + shared + "/revisions", "reviewer", null)
                                    .status())
                    .isEqualTo(201);
        status(shared, "ARCHIVED");
        jdbc.update("UPDATE content.media_asset SET size_bytes = ?", 100L << 20);
        String own = "";
        for (int i = 0; i < 10; i++) {
            own = draft(withMedia(listening())).path("id").asString();
            jdbc.update(
                    "UPDATE content.media_asset SET size_bytes = ? WHERE size_bytes < 100",
                    194L << 20);
        }
        var before = stored();
        // 100 + 10 * 194 = 2040 MB, so 8 MB are left.
        var test = draft(withMedia(listening()));
        jdbc.update(
                "UPDATE content.media_asset SET size_bytes = ? WHERE size_bytes < 100",
                (8L << 20) - 4);

        var tooMuch = listening();
        attach(
                tooMuch.at("/sections/0"),
                "IMAGE",
                upload("reviewer", "IMAGE", "image/png", "12345"));
        media(tooMuch.at("/sections/0"))
                .addObject()
                .put("kind", "AUDIO")
                .put("id", test.at("/sections/0/media/0/id").asString());
        var refused = put(test.path("id").asString(), tooMuch);
        assertThat(refused.status()).isEqualTo(422);
        assertThat(refused.error()).isEqualTo("DRAFTS_TOO_LARGE");
        assertThat(stored()).hasSize(before.size() + 1);

        media(tooMuch.at("/sections/0")).remove(0);
        attach(
                tooMuch.at("/sections/0"),
                "IMAGE",
                upload("reviewer", "IMAGE", "image/png", "1234"));
        assertThat(put(test.path("id").asString(), tooMuch).status())
                .as("exactly 2 GB")
                .isEqualTo(200);

        // Full: no new file, but words can still change, and other authors notice nothing.
        jdbc.update("UPDATE content.media_asset SET size_bytes = size_bytes + 1");
        var words = read(own);
        var edited = listening().put("title", "Edited");
        media(edited.at("/sections/0"))
                .addObject()
                .put("kind", "AUDIO")
                .put("id", words.at("/sections/0/media/0/id").asString());
        assertThat(put(own, edited).status()).isEqualTo(200);
        var another = listening();
        attach(another.at("/sections/0"), "AUDIO", upload("reviewer", "AUDIO", "audio/mpeg", "1"));
        assertThat(api.send("POST", TESTS, "reviewer", another.toString()).error())
                .isEqualTo("DRAFTS_TOO_LARGE");
        var theirs = listening();
        attach(theirs.at("/sections/0"), "AUDIO", upload("learner", "AUDIO", "audio/mpeg", "1"));
        assertThat(api.send("POST", TESTS, "learner", theirs.toString()).status()).isEqualTo(201);

        grant("reviewer", "ADMIN");
        another = listening();
        attach(another.at("/sections/0"), "AUDIO", upload("reviewer", "AUDIO", "audio/mpeg", "1"));
        assertThat(api.send("POST", TESTS, "reviewer", another.toString()).status()).isEqualTo(201);
    }

    @Test
    void limitsTheSizeOfATest() throws IOException {
        var test = draft(withMedia(listening()));
        String id = test.path("id").asString();
        jdbc.update("UPDATE content.media_asset SET size_bytes = ?", (200L << 20) - 4);
        var before = stored();
        var request = listening();
        var section = request.at("/sections/0");
        media(section)
                .addObject()
                .put("kind", "AUDIO")
                .put("id", test.at("/sections/0/media/0/id").asString());
        attach(section, "AUDIO", upload("reviewer", "AUDIO", "audio/mpeg", "12345"));
        var refused = put(id, request);
        assertThat(refused.status()).isEqualTo(422);
        assertThat(refused.error()).isEqualTo("TEST_TOO_LARGE");
        assertThat(stored()).isEqualTo(before);
        assertThat(read(id).at("/sections/0/media/0/id"))
                .isEqualTo(test.at("/sections/0/media/0/id"));

        media(section).remove(1);
        attach(section, "AUDIO", upload("reviewer", "AUDIO", "audio/mpeg", "1234"));
        assertThat(put(id, request).status()).as("exactly 200 MB").isEqualTo(200);
    }
}
