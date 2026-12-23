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
        String last = "";
        for (int i = 0; i < 10; i++) {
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
        assertThat(count("test")).isEqualTo(11);
        assertThat(api.send("PUT", TESTS + "/" + last, "learner", listening().toString()).status())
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
        for (int i = 0; i < 9; i++) create("learner");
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
        assertThat(count("test")).isEqualTo(11);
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
