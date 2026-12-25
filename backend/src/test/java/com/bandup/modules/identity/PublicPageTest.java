package com.bandup.modules.identity;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.modules.content.catalog.CatalogApiTestBase;
import com.bandup.modules.identity.api.IdentityApi;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

/** Shares the catalog tests' application, which already runs with real storage. */
class PublicPageTest extends CatalogApiTestBase {
    @Autowired IdentityApi identity;

    private Reply edit(String user, String handle, String bio) {
        var body = JSON.createObjectNode().put("handle", handle).put("bio", bio);
        return api.send("PUT", "/profile/public-page", user, body.toString());
    }

    private Reply show(String user, boolean visible) {
        return api.send("PUT", "/profile/visibility", user, "{\"visible\":" + visible + "}");
    }

    private Reply read(String reader, String handle) {
        return api.send("GET", "/learners/" + handle, reader, null);
    }

    private void publish(String user, String handle) {
        assertThat(edit(user, handle, null).status()).isEqualTo(200);
        assertThat(show(user, true).status()).isEqualTo(200);
    }

    private void picture(String user, String kind, String text) throws IOException {
        String path = "/profile/" + kind;
        var form = api.send("POST", path + "/uploads", user, null).data();
        Map<String, String> fields = new HashMap<>();
        form.path("fields")
                .properties()
                .forEach(f -> fields.put(f.getKey(), f.getValue().asString()));
        String key = form.path("key").asString();
        var upload =
                new ObjectStorage.Upload(
                        key,
                        form.path("url").asString(),
                        fields,
                        Instant.parse(form.path("expiresAt").asString()));
        assertThat(ObjectStorageTest.post(upload, text.getBytes()).status()).isEqualTo(204);
        assertThat(api.send("PUT", path, user, "{\"uploadKey\":\"" + key + "\"}").status())
                .isEqualTo(200);
    }

    private void status(String user, String status) {
        jdbc.update("UPDATE identity.app_user SET status = ? WHERE auth_user_id = ?", status, user);
    }

    @Test
    void showsOnlyWhatALearnerChoseToShow() throws IOException {
        picture("an", "avatar", "face");
        picture("an", "cover", "hills");
        String bio = "<b>Học</b> mỗi tối, https://example.test";
        assertThat(edit("an", " Minh-An ", "  " + bio + " ").data().path("handle").asString())
                .isEqualTo("minh-an");
        jdbc.update(
                "UPDATE identity.app_user SET created_at = '2026-11-30T18:00:00Z' WHERE auth_user_id = 'an'");
        assertThat(show("an", true).data().path("visible").asBoolean()).isTrue();

        var page = read("binh", "minh-an").data();
        // Anything added here is seen by everyone: scores, goals, exam dates and emails never are.
        assertThat(page.propertyNames())
                .containsExactlyInAnyOrder(
                        "id",
                        "handle",
                        "displayName",
                        "avatarUrl",
                        "coverUrl",
                        "bio",
                        "joinedMonth");
        assertThat(page.path("displayName").asString()).isEqualTo("an");
        assertThat(page.path("bio").asString()).isEqualTo(bio);
        assertThat(page.path("joinedMonth").asString())
                .as("the learner's own month: it is already December in Vietnam")
                .isEqualTo("2026-12");
        assertThat(ObjectStorageTest.get(page.path("avatarUrl").asString()).text())
                .isEqualTo("face");
        assertThat(ObjectStorageTest.get(page.path("coverUrl").asString()).text())
                .isEqualTo("hills");
        assertThat(read("binh", "MINH-AN").status()).isEqualTo(200);
        assertThat(read(null, "minh-an").status()).isEqualTo(401);
    }

    @Test
    void hiddenLockedDeletedAndUnknownLookTheSame() {
        publish("hidden", "hidden-one");
        show("hidden", false);
        publish("locked", "locked-one");
        status("locked", "SUSPENDED");
        publish("deleted", "deleted-one");
        status("deleted", "DELETED");

        var nobody = read("binh", "nobody-here");
        assertThat(nobody.status()).isEqualTo(404);
        for (String handle :
                List.of(
                        "hidden-one",
                        "locked-one",
                        "deleted-one",
                        "a",
                        "ten%20la",
                        "ng%C6%B0%E1%BB%9Di")) {
            var reply = read("binh", handle);
            assertThat(reply.status()).as(handle).isEqualTo(404);
            assertThat(reply.body()).as(handle).isEqualTo(nobody.body());
        }
        assertThat(read("hidden", "hidden-one").status()).as("the owner").isEqualTo(404);
    }

    @Test
    void startsHiddenAndNeedsAnAddressToShow() {
        var profile = api.send("GET", "/profile", "an", null).data();
        assertThat(profile.path("visible").asBoolean()).isFalse();
        assertThat(profile.path("handle").isNull()).isTrue();
        var refused = show("an", true);
        assertThat(refused.status()).isEqualTo(400);
        assertThat(refused.error()).isEqualTo("INVALID_PROFILE");
        assertThat(api.send("PUT", "/profile/visibility", "an", "{}").status()).isEqualTo(400);

        assertThat(edit("an", "minh-an", null).status()).isEqualTo(200);
        assertThat(read("binh", "minh-an").status()).as("saving shows nothing").isEqualTo(404);

        // A form from before this feature must not touch any of it.
        show("an", true);
        api.send(
                "PUT",
                "/profile",
                "an",
                "{\"displayName\":\"An\",\"explanationLocale\":\"vi\",\"timezone\":\"UTC\"}");
        assertThat(read("binh", "minh-an").data().path("displayName").asString()).isEqualTo("An");
    }

    @Test
    void everyRouteNeedsASession() {
        for (String[] call :
                new String[][] {
                    {"PUT", "/profile/public-page", "{\"handle\":\"minh-an\"}"},
                    {"PUT", "/profile/visibility", "{\"visible\":true}"},
                    {"POST", "/profile/cover/uploads", null},
                    {"PUT", "/profile/cover", "{\"uploadKey\":\"x\"}"},
                    {"DELETE", "/profile/cover", null}
                })
            assertThat(api.send(call[0], call[1], null, call[2]).status())
                    .as(call[0] + " " + call[1])
                    .isEqualTo(401);
    }

    @Test
    void refusesUnusableAddressesAndIntroductions() {
        for (String handle :
                List.of(
                        "",
                        "ab",
                        "a".repeat(31),
                        "a-".repeat(50_000),
                        "-minh",
                        "minh-",
                        "minh--an",
                        "minh_an",
                        "minh an",
                        "mính",
                        "мinh"))
            assertThat(edit("an", handle, null).status())
                    .as(handle.substring(0, Math.min(handle.length(), 40)))
                    .isEqualTo(400);
        assertThat(edit("an", null, null).status()).isEqualTo(400);
        assertThat(edit("an", "minh-an", "x".repeat(161)).status()).isEqualTo(400);
        assertThat(edit("an", "minh-an", "a\nb").status()).isEqualTo(400);
        assertThat(edit("an", "minh-an", "x".repeat(160)).status()).isEqualTo(200);
        assertThat(edit("an", "minh-an", " ").data().path("bio").isNull()).isTrue();
    }

    @Test
    void takenAndReservedAnswerTheSame() {
        assertThat(edit("hidden", "minh-an", null).status()).isEqualTo(200);
        var taken = edit("an", "MINH-AN", null);
        assertThat(taken.status()).isEqualTo(409);
        assertThat(taken.error()).isEqualTo("HANDLE_TAKEN");
        for (String handle : List.of("bandup-vn", "admin", "quan-tri-vien", "nam-support"))
            assertThat(edit("an", handle, null).body()).as(handle).isEqualTo(taken.body());
        assertThat(edit("an", "badminton", null).status()).isEqualTo(200);
        assertThat(edit("binh", "yeu-me", null).status()).isEqualTo(200);
    }

    @Test
    void oneOfTwoGetsAnAddress() throws Exception {
        for (String user : List.of("an", "binh")) userId(user);
        List<Callable<Integer>> calls =
                List.of(
                        () -> edit("an", "minh-an", null).status(),
                        () -> edit("binh", "minh-an", null).status());
        List<Integer> statuses = new ArrayList<>();
        try (var pool = Executors.newFixedThreadPool(2)) {
            for (var result : pool.invokeAll(calls)) statuses.add(result.get());
        }
        assertThat(statuses).containsExactlyInAnyOrder(200, 409);
    }

    @Test
    void correctsAnAddressOnceThenWaits() {
        assertThat(edit("an", "mihn-an", null).data().path("handleChangeableAt").isNull()).isTrue();
        var corrected = edit("an", "minh-an", null).data();
        assertThat(Instant.parse(corrected.path("handleChangeableAt").asString()))
                .isAfter(Instant.now().plusSeconds(29 * 86_400));
        var locked = edit("an", "an-minh", null);
        assertThat(locked.status()).isEqualTo(409);
        assertThat(locked.error()).isEqualTo("HANDLE_LOCKED");
        assertThat(edit("an", "minh-an", "Chào").status()).as("the same one").isEqualTo(200);
        assertThat(edit("binh", "mihn-an", null).status()).as("the old one is free").isEqualTo(200);

        jdbc.update(
                "UPDATE identity.app_user SET handle_changed_at = now() - interval '30 days' WHERE auth_user_id = 'an'");
        assertThat(edit("an", "an-minh", null).status()).isEqualTo(200);
    }

    @Test
    void administratorsTakeAPageDown() throws IOException {
        grant("boss", "ADMIN");
        picture("an", "avatar", "face");
        picture("an", "cover", "hills");
        edit("an", "minh-an", "Xấu");
        show("an", true);
        var page = read("boss", "minh-an").data();
        String path = "/admin/users/" + page.path("id").asString() + "/public-page";

        assertThat(api.send("DELETE", path, null, null).status()).isEqualTo(401);
        for (String user : List.of("an", "binh", "reviewer"))
            assertThat(api.send("DELETE", path, user, null).status()).as(user).isEqualTo(403);
        assertThat(read("binh", "minh-an").status()).isEqualTo(200);

        for (int i = 0; i < 2; i++)
            assertThat(api.send("DELETE", path, "boss", null).status()).isEqualTo(200);
        assertThat(read("binh", "minh-an").status()).isEqualTo(404);
        for (String url : List.of("avatarUrl", "coverUrl"))
            assertThat(ObjectStorageTest.get(page.path(url).asString()).status()).isEqualTo(404);
        var profile = api.send("GET", "/profile", "an", null).data();
        assertThat(profile.path("displayName").asString()).isEqualTo("Người học");
        for (String field : List.of("avatarUrl", "coverUrl", "bio", "handle"))
            assertThat(profile.path(field).isNull()).as(field).isTrue();
        String unknown = "/admin/users/" + UUID.randomUUID() + "/public-page";
        assertThat(api.send("DELETE", unknown, "boss", null).status()).isEqualTo(404);
    }

    @Test
    void cardsHideWhoeverIsHidden() throws IOException {
        picture("an", "avatar", "face");
        publish("an", "minh-an");
        UUID an = UUID.fromString(userId("an"));
        UUID binh = UUID.fromString(userId("binh"));
        var cards = identity.learnerCards(List.of(an, binh, UUID.randomUUID()));
        assertThat(cards).containsOnlyKeys(an, binh);
        assertThat(cards.get(an).visible()).isTrue();
        assertThat(cards.get(an).handle()).isEqualTo("minh-an");
        assertThat(ObjectStorageTest.get(cards.get(an).avatarUrl()).text()).isEqualTo("face");
        assertThat(cards.get(binh).visible()).isFalse();

        status("an", "SUSPENDED");
        var locked = identity.learnerCards(List.of(an)).get(an);
        assertThat(locked.visible()).isFalse();
        assertThat(locked.avatarUrl()).isNull();
        assertThat(locked.handle()).isNull();
        status("an", "DELETED");
        assertThat(identity.learnerCards(List.of(an))).isEmpty();
    }
}
