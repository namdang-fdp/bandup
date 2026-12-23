package com.bandup.modules.content.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.service.impl.TestDraftServiceImpl;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

class DraftMediaTest extends CatalogApiTestBase {
    private static final String FORM = "{\"kind\":\"AUDIO\",\"contentType\":\"audio/mpeg\"}";

    private static ObjectNode listening() {
        return json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.LISTENING)));
    }

    private static JsonNode section(JsonNode test) {
        return test.at("/sections/0");
    }

    private JsonNode saved(String text) throws IOException {
        var request = listening();
        attach(section(request), "AUDIO", upload("reviewer", "AUDIO", "audio/mpeg", text));
        return draft(request);
    }

    private static ObjectNode listeningWith(String kind, String id, String uploadKey) {
        var request = listening();
        var media = media(section(request)).addObject().put("kind", kind);
        if (id != null) media.put("id", id);
        if (uploadKey != null) media.put("uploadKey", uploadKey);
        return request;
    }

    private static String mediaId(JsonNode test) {
        return section(test).at("/media/0/id").asString();
    }

    private static String url(JsonNode test) {
        return section(test).at("/media/0/url").asString();
    }

    private List<String> keys() {
        return jdbc.queryForList(
                "SELECT object_key FROM content.media_asset ORDER BY object_key", String.class);
    }

    @Test
    void attachesAnUploadedFile() throws IOException {
        var test = saved("listen to this");
        assertThat(test.path("problems").isEmpty()).isTrue();
        assertThat(keys()).singleElement().asString().matches("media/content-audio/[0-9a-f-]{36}");
        assertThat(section(test).at("/media/0/mimeType").asString()).isEqualTo("audio/mpeg");
        assertThat(test.toString()).doesNotContain("objectKey", "tmp/");
        assertThat(ObjectStorageTest.get(url(test)).text()).isEqualTo("listen to this");
        assertThat(ObjectStorageTest.get(url(read(test.path("id").asString()))).status())
                .isEqualTo(200);
    }

    @Test
    void refusesAnotherAuthorsUpload() throws IOException {
        var test = saved("mine");
        var before = keys();
        String foreign = upload("reviewer2", "AUDIO", "audio/mpeg", "theirs");
        var reply = put(test.path("id").asString(), listeningWith("AUDIO", null, foreign));
        assertThat(reply.status()).isEqualTo(403);
        assertThat(keys()).isEqualTo(before);
        assertThat(mediaId(read(test.path("id").asString()))).isEqualTo(mediaId(test));
        var wrongKind =
                listeningWith("IMAGE", null, upload("reviewer", "AUDIO", "audio/mpeg", "a"));
        assertThat(api.send("POST", TESTS, "reviewer", wrongKind.toString()).status())
                .isEqualTo(403);
    }

    @Test
    void keepsMediaById() throws IOException {
        var test = saved("keep me");
        String id = test.path("id").asString();
        var before = keys();
        var kept = put(id, listeningWith("AUDIO", mediaId(test), null));
        assertThat(kept.status()).isEqualTo(200);
        assertThat(keys()).isEqualTo(before);
        assertThat(mediaId(kept.data())).isNotEqualTo(mediaId(test));
        assertThat(ObjectStorageTest.get(url(kept.data())).text()).isEqualTo("keep me");

        String current = mediaId(kept.data());
        String elsewhere = mediaId(saved("other test"));
        for (var bad :
                List.of(
                        listeningWith("AUDIO", mediaId(test), null),
                        listeningWith("AUDIO", elsewhere, null),
                        listeningWith("IMAGE", current, null),
                        listeningWith("AUDIO", null, null),
                        listeningWith(
                                "AUDIO",
                                current,
                                upload("reviewer", "AUDIO", "audio/mpeg", "both")))) {
            var reply = put(id, bad);
            assertThat(reply.status()).as(section(bad).path("media").toString()).isEqualTo(400);
        }
        assertThat(mediaId(read(id))).isEqualTo(current);
    }

    @Test
    void deletesTheRemovedFileAfterCommit() throws IOException {
        var test = saved("remove me");
        assertThat(put(test.path("id").asString(), listening()).status()).isEqualTo(200);
        assertThat(keys()).isEmpty();
        assertThat(ObjectStorageTest.get(url(test)).status()).isEqualTo(404);
    }

    @Test
    void failedSaveLeavesNothing() throws IOException {
        var test = saved("still here");
        String id = test.path("id").asString();
        var before = stored();
        String good = upload("reviewer", "AUDIO", "audio/mpeg", "first");
        String missing = good.substring(0, good.lastIndexOf('/') + 1) + UUID.randomUUID();
        var request = listeningWith("AUDIO", null, good);
        attach(section(request), "AUDIO", missing);
        assertThat(put(id, request).status()).isEqualTo(404);

        // The file is copied, then the save fails inside the transaction.
        request = listeningWith("AUDIO", null, good);
        media(section(request)).addObject().put("kind", "AUDIO").put("id", unknownId());
        assertThat(put(id, request).status()).isEqualTo(400);

        assertThat(stored()).isEqualTo(before);
        assertThat(read(id).path("sections").get(0).path("groups"))
                .isEqualTo(section(test).path("groups"));
        assertThat(ObjectStorageTest.get(url(test)).text()).isEqualTo("still here");
    }

    @Test
    void refusesOtherTypes() {
        for (String form :
                List.of(
                        "{\"kind\":\"IMAGE\",\"contentType\":\"image/svg+xml\"}",
                        "{\"kind\":\"AUDIO\",\"contentType\":\"image/png\"}",
                        "{\"kind\":\"VIDEO\",\"contentType\":\"video/mp4\"}",
                        "{\"kind\":\"AUDIO\"}",
                        "{\"contentType\":\"audio/mpeg\"}"))
            assertThat(api.send("POST", TESTS + "/uploads", "reviewer", form).status())
                    .as(form)
                    .isEqualTo(400);
    }

    @Test
    void limitsUploadRequests() {
        forbidWriting("outsider");
        for (int i = 0; i < 21; i++)
            assertThat(api.send("POST", TESTS + "/uploads", "outsider", FORM).status())
                    .isEqualTo(403);
        // Tokens return every three seconds, so a slow run may pass a call or two more than 20.
        int passed = 0;
        Reply reply;
        do {
            reply = api.send("POST", TESTS + "/uploads", "reviewer", FORM);
        } while (reply.status() == 200 && ++passed < 30);
        assertThat(passed).isBetween(20, 22);
        assertThat(reply.status()).isEqualTo(429);
        assertThat(reply.error()).isEqualTo("RATE_LIMITED");
        assertThat(reply.body().at("/error/details/retryAfterSeconds").asInt()).isPositive();
        assertThat(api.send("POST", TESTS + "/uploads", "reviewer2", FORM).status()).isEqualTo(200);
        // RateLimiterTest covers the daily bucket; spending 30 tokens here would take half a
        // minute.
        assertThat(ReflectionTestUtils.getField(TestDraftServiceImpl.class, "UPLOAD_LIMIT"))
                .isEqualTo(new RateLimit("content-upload", 20, 30));
    }
}
