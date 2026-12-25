package com.bandup.modules.identity;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.modules.content.catalog.CatalogApiTestBase;

import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/** Shares the catalog tests' application, which already runs with real storage. */
class PictureTest extends CatalogApiTestBase {
    private static final String AVATAR = "/profile/avatar";
    private static final String COVER = "/profile/cover";

    private ObjectStorage.Upload form(String user) {
        return form(user, AVATAR);
    }

    private ObjectStorage.Upload form(String user, String picture) {
        var reply = api.send("POST", picture + "/uploads", user, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        Map<String, String> fields = new HashMap<>();
        reply.data()
                .path("fields")
                .properties()
                .forEach(f -> fields.put(f.getKey(), f.getValue().asString()));
        return new ObjectStorage.Upload(
                reply.data().path("key").asString(),
                reply.data().path("url").asString(),
                fields,
                Instant.parse(reply.data().path("expiresAt").asString()));
    }

    private String uploaded(String user, String text) throws IOException {
        var form = form(user);
        assertThat(ObjectStorageTest.post(form, text.getBytes()).status()).isEqualTo(204);
        return form.key();
    }

    private int save(String user, String uploadKey) {
        return api.send("PUT", AVATAR, user, "{\"uploadKey\":\"" + uploadKey + "\"}").status();
    }

    /** Null without a picture. */
    private String url(String user) {
        return api.send("GET", "/profile", user, null).data().path("avatarUrl").asString(null);
    }

    @Test
    void setsReplacesAndRemovesThePicture() throws IOException {
        assertThat(url("an")).isNull();
        assertThat(save("an", uploaded("an", "first"))).isEqualTo(200);
        String first = url("an");
        assertThat(first).contains("/media/avatar/").doesNotContain("tmp/");
        assertThat(ObjectStorageTest.get(first).text()).isEqualTo("first");
        assertThat(url("binh")).isNull();

        assertThat(save("an", uploaded("an", "second"))).isEqualTo(200);
        String second = url("an");
        assertThat(ObjectStorageTest.get(second).text()).isEqualTo("second");
        assertThat(ObjectStorageTest.get(first).status()).isEqualTo(404);

        // The other ways to write a profile leave the picture alone.
        var renamed =
                api.send(
                        "PUT",
                        "/profile",
                        "an",
                        "{\"displayName\":\"An\",\"explanationLocale\":\"vi\",\"timezone\":\"UTC\"}");
        assertThat(renamed.data().path("avatarUrl").asString()).contains("/media/avatar/");

        for (int i = 0; i < 2; i++) {
            var removed = api.send("DELETE", AVATAR, "an", null);
            assertThat(removed.status()).isEqualTo(200);
            assertThat(removed.data().path("avatarUrl").isNull()).isTrue();
        }
        assertThat(ObjectStorageTest.get(second).status()).isEqualTo(404);
    }

    @Test
    void coverIsAPictureOfItsOwn() throws IOException {
        assertThat(save("an", uploaded("an", "face"))).isEqualTo(200);
        assertThat(saveCover("an", form("an").key())).as("uploaded as an avatar").isEqualTo(403);
        assertThat(saveCover("an", uploadedCover("binh", "theirs"))).isEqualTo(403);

        assertThat(saveCover("an", uploadedCover("an", "first"))).isEqualTo(200);
        String first = coverUrl("an");
        assertThat(first).contains("/media/cover/");
        assertThat(saveCover("an", uploadedCover("an", "second"))).isEqualTo(200);
        String second = coverUrl("an");
        assertThat(ObjectStorageTest.get(second).text()).isEqualTo("second");
        assertThat(ObjectStorageTest.get(first).status()).isEqualTo(404);

        for (int i = 0; i < 2; i++)
            assertThat(api.send("DELETE", COVER, "an", null).status()).isEqualTo(200);
        assertThat(coverUrl("an")).isNull();
        assertThat(ObjectStorageTest.get(second).status()).isEqualTo(404);
        assertThat(ObjectStorageTest.get(url("an")).text()).isEqualTo("face");
    }

    private String uploadedCover(String user, String text) throws IOException {
        var form = form(user, COVER);
        assertThat(ObjectStorageTest.post(form, text.getBytes()).status()).isEqualTo(204);
        return form.key();
    }

    private int saveCover(String user, String uploadKey) {
        return api.send("PUT", COVER, user, "{\"uploadKey\":\"" + uploadKey + "\"}").status();
    }

    private String coverUrl(String user) {
        return api.send("GET", "/profile", user, null).data().path("coverUrl").asString(null);
    }

    @Test
    void keepsThePictureWhenAnUploadCannotBeUsed() throws IOException {
        assertThat(save("an", uploaded("an", "mine"))).isEqualTo(200);
        assertThat(save("an", uploaded("binh", "theirs"))).isEqualTo(403);
        assertThat(save("an", "media/avatar/" + UUID.randomUUID())).isEqualTo(403);
        String unused = form("an").key();
        assertThat(save("an", unused)).isEqualTo(404);
        assertThat(save("an", "")).isEqualTo(400);
        assertThat(ObjectStorageTest.get(url("an")).text()).isEqualTo("mine");
    }

    @Test
    void refusesFilesOverOneMegabyteAndOtherTypes() throws IOException {
        assertThat(ObjectStorageTest.post(form("an"), new byte[(1 << 20) + 1]).status())
                .isEqualTo(400);
        var form = form("an");
        form.fields().put("Content-Type", "text/html");
        assertThat(ObjectStorageTest.post(form, "x".getBytes()).status()).isEqualTo(403);
    }

    @Test
    void needsASessionAndLimitsUploads() {
        assertThat(api.send("POST", AVATAR + "/uploads", null, null).status()).isEqualTo(401);
        assertThat(api.send("PUT", AVATAR, null, "{\"uploadKey\":\"x\"}").status()).isEqualTo(401);
        assertThat(api.send("DELETE", AVATAR, null, null).status()).isEqualTo(401);
        // Tokens return every six seconds, so a slow run may pass a call or two more than 10.
        int passed = 0;
        while (api.send("POST", AVATAR + "/uploads", "busy", null).status() == 200) passed++;
        assertThat(passed).isBetween(10, 12);
    }
}
