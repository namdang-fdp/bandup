package com.bandup.modules.community;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.CommittedEvents;
import com.bandup.modules.community.api.CommunityApi;
import com.bandup.modules.community.event.FriendshipChangedEvent;
import com.bandup.modules.content.catalog.CatalogApiTestBase;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ConfigurableApplicationContext;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.StreamSupport;

/** Shares the catalog tests' application. Every learner starts visible as "{name}-page". */
class FriendsTest extends CatalogApiTestBase {
    @Autowired ConfigurableApplicationContext context;
    @Autowired CommunityApi community;

    @BeforeEach
    void start() {
        jdbc.update("DELETE FROM community.block");
        jdbc.update("DELETE FROM community.friendship");
        for (String user : List.of("an", "binh", "chi")) join(user, user);
    }

    private void join(String user, String name) {
        userId(user);
        jdbc.update(
                "UPDATE identity.app_user SET handle = ?, display_name = ?, visible = true WHERE auth_user_id = ?",
                user + "-page",
                name,
                user);
    }

    private void show(String user, boolean visible) {
        assertThat(
                        api.send(
                                        "PUT",
                                        "/profile/visibility",
                                        user,
                                        "{\"visible\":" + visible + "}")
                                .status())
                .isEqualTo(200);
    }

    private Reply call(String method, String user, String other, String action) {
        return api.send(method, "/friends/" + userId(other) + action, user, null);
    }

    private Reply request(String user, String other) {
        return call("POST", user, other, "/request");
    }

    private Reply accept(String user, String other) {
        return call("POST", user, other, "/accept");
    }

    private void remove(String user, String other) {
        assertThat(call("DELETE", user, other, "").status()).isEqualTo(200);
    }

    private void block(String user, String other) {
        assertThat(call("PUT", user, other, "/block").status()).isEqualTo(200);
    }

    private void unblock(String user, String other) {
        assertThat(call("DELETE", user, other, "/block").status()).isEqualTo(200);
    }

    private void befriend(String user, String other) {
        assertThat(relation(request(user, other))).isEqualTo("SENT");
        assertThat(relation(accept(other, user))).isEqualTo("FRIENDS");
    }

    private static String relation(Reply reply) {
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data().path("relation").asString();
    }

    /** "name RELATION" for everyone on the learner's own page. */
    private List<String> list(String user) {
        return rows(api.send("GET", "/friends", user, null));
    }

    private Reply search(String user, String text) {
        return api.send(
                "GET",
                "/friends/search?q=" + URLEncoder.encode(text, StandardCharsets.UTF_8),
                user,
                null);
    }

    private static List<String> rows(Reply reply) {
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return StreamSupport.stream(reply.data().spliterator(), false)
                .map(row ->
                        row.path("displayName").asString() + " " + row.path("relation").asString())
                .toList();
    }

    private static List<Integer> together(List<Callable<Integer>> calls) throws Exception {
        List<Integer> statuses = new ArrayList<>();
        try (var pool = Executors.newFixedThreadPool(calls.size())) {
            for (var result : pool.invokeAll(calls)) statuses.add(result.get());
        }
        return statuses;
    }

    private int pairs(String status) {
        return jdbc.queryForObject(
                "SELECT count(*) FROM community.friendship WHERE status = ?",
                Integer.class,
                status);
    }

    @Test
    void askAcceptAndEnd() {
        assertThat(relation(request("an", "binh"))).isEqualTo("SENT");
        assertThat(relation(request("an", "binh"))).as("again").isEqualTo("SENT");
        assertThat(list("an")).containsExactly("binh SENT");
        assertThat(list("binh")).containsExactly("an RECEIVED");
        assertThat(list("chi")).isEmpty();
        assertThat(accept("an", "binh").status()).as("own request").isEqualTo(404);

        assertThat(relation(accept("binh", "an"))).isEqualTo("FRIENDS");
        assertThat(relation(accept("binh", "an"))).as("again").isEqualTo("FRIENDS");
        assertThat(list("an")).containsExactly("binh FRIENDS");
        assertThat(relation(call("GET", "binh", "an", ""))).isEqualTo("FRIENDS");

        remove("binh", "an");
        remove("binh", "an");
        assertThat(list("an")).isEmpty();
        assertThat(relation(request("binh", "an"))).isEqualTo("SENT");
        assertThat(list("an")).containsExactly("binh RECEIVED");
    }

    @Test
    void acceptingARequestThatWasTakenBackAsksNobody() {
        request("an", "binh");
        remove("an", "binh");
        assertThat(accept("binh", "an").status()).isEqualTo(404);
        assertThat(list("an")).isEmpty();
        assertThat(list("binh")).isEmpty();
    }

    @Test
    void twoWhoAskEachOtherAtOnceBecomeFriendsOnce() throws Exception {
        for (int round = 0; round < 10; round++) {
            jdbc.update("DELETE FROM community.friendship");
            assertThat(
                            together(
                                    List.of(
                                            () -> request("an", "binh").status(),
                                            () -> request("binh", "an").status())))
                    .containsExactly(200, 200);
            assertThat(list("an")).containsExactly("binh FRIENDS");
            assertThat(list("binh")).containsExactly("an FRIENDS");
            assertThat(pairs("ACCEPTED")).isEqualTo(1);
        }
    }

    @Test
    void noRequestSlipsPastABlock() throws Exception {
        for (int round = 0; round < 10; round++) {
            jdbc.update("DELETE FROM community.block");
            jdbc.update("DELETE FROM community.friendship");
            var statuses =
                    together(
                            List.of(
                                    () -> request("an", "binh").status(),
                                    () -> call("PUT", "binh", "an", "/block").status()));
            assertThat(statuses.get(0)).isIn(200, 404);
            assertThat(statuses.get(1)).isEqualTo(200);
            assertThat(pairs("PENDING")).isZero();
            assertThat(list("an")).isEmpty();
        }
    }

    @Test
    void theOneWhoWasDeclinedIsNotTold() {
        request("an", "binh");
        remove("binh", "an");
        assertThat(list("binh")).isEmpty();
        assertThat(list("an")).containsExactly("binh SENT");
        assertThat(relation(request("an", "binh"))).isEqualTo("SENT");

        // Neither taking it back nor blocking for a moment makes the next one arrive.
        remove("an", "binh");
        assertThat(list("an")).isEmpty();
        assertThat(relation(request("an", "binh"))).isEqualTo("SENT");
        assertThat(list("binh")).isEmpty();
        block("an", "binh");
        unblock("an", "binh");
        assertThat(relation(request("an", "binh"))).isEqualTo("SENT");
        assertThat(list("binh")).isEmpty();
        assertThat(accept("binh", "an").status()).isEqualTo(404);

        jdbc.update("UPDATE community.friendship SET quiet_until = now()");
        remove("an", "binh");
        request("an", "binh");
        assertThat(list("binh")).as("30 days later").containsExactly("an RECEIVED");
    }

    @Test
    void whoeverDeclinedMayChangeTheirMind() {
        request("an", "binh");
        remove("binh", "an");
        assertThat(relation(request("binh", "an"))).isEqualTo("FRIENDS");

        remove("an", "binh");
        request("an", "binh");
        assertThat(list("binh")).containsExactly("an RECEIVED");
    }

    @Test
    void hidingTakesEffectAtOnceAndLosesNothing() {
        befriend("an", "binh");
        request("chi", "an");
        show("an", false);
        assertThat(list("binh")).isEmpty();
        assertThat(list("chi")).isEmpty();
        assertThat(rows(search("binh", "an-page"))).isEmpty();
        assertThat(call("GET", "binh", "an", "").status()).isEqualTo(404);

        assertThat(list("an")).containsExactly("binh FRIENDS", "chi RECEIVED");
        for (Reply reply :
                List.of(accept("an", "chi"), request("an", "chi"), search("an", "chi-page"))) {
            assertThat(reply.status()).isEqualTo(409);
            assertThat(reply.error()).isEqualTo("PAGE_HIDDEN");
        }

        show("an", true);
        assertThat(list("binh")).containsExactly("an FRIENDS");
        show("chi", false);
        assertThat(accept("an", "chi").status()).as("the sender hid").isEqualTo(404);
        show("chi", true);
        assertThat(relation(accept("an", "chi"))).isEqualTo("FRIENDS");
    }

    @Test
    void hiddenBlockingLockedDeletedAndUnknownLookTheSame() {
        for (String user : List.of("hidden", "locked", "deleted", "blocking")) join(user, user);
        show("hidden", false);
        jdbc.update(
                "UPDATE identity.app_user SET status = 'SUSPENDED' WHERE auth_user_id = 'locked'");
        block("blocking", "an");
        var ids = new ArrayList<String>();
        for (String user : List.of("hidden", "locked", "deleted", "blocking"))
            ids.add(
                    jdbc.queryForObject(
                            "SELECT id::text FROM identity.app_user WHERE auth_user_id = ?",
                            String.class,
                            user));
        jdbc.update(
                "UPDATE identity.app_user SET status = 'DELETED' WHERE auth_user_id = 'deleted'");

        for (String[] route :
                new String[][] {
                    {"GET", ""},
                    {"POST", "/request"},
                    {"POST", "/accept"},
                    {"PUT", "/block"},
                    {"DELETE", "/block"},
                    {"DELETE", ""}
                }) {
            var nobody = api.send(route[0], "/friends/" + UUID.randomUUID() + route[1], "an", null);
            for (String id : ids) {
                var reply = api.send(route[0], "/friends/" + id + route[1], "an", null);
                assertThat(reply.status()).as(route[0] + route[1]).isEqualTo(nobody.status());
                assertThat(reply.body()).as(route[0] + route[1]).isEqualTo(nobody.body());
            }
        }
        for (String id : ids) api.send("PUT", "/friends/" + id + "/block", "an", null);
        assertThat(list("an")).as("blocking them tells nothing either").isEmpty();
        for (String handle :
                List.of("hidden-page", "locked-page", "deleted-page", "blocking-page")) {
            assertThat(rows(search("an", handle))).as(handle).isEmpty();
            var page = api.send("GET", "/learners/" + handle, "an", null);
            assertThat(page.status()).as(handle).isEqualTo(404);
            assertThat(page.body())
                    .isEqualTo(api.send("GET", "/learners/nobody-here", "an", null).body());
        }
        assertThat(request("an", "an").status()).as("oneself").isEqualTo(404);
    }

    @Test
    void blockingEndsTheFriendshipAndIsOneSided() {
        befriend("an", "binh");
        block("an", "binh");
        assertThat(list("an")).containsExactly("binh BLOCKED");
        assertThat(list("binh")).isEmpty();
        assertThat(rows(search("binh", "an-page"))).isEmpty();
        assertThat(rows(search("an", "binh-page"))).isEmpty();
        assertThat(api.send("GET", "/learners/an-page", "binh", null).status()).isEqualTo(404);
        assertThat(api.send("GET", "/learners/binh-page", "an", null).status()).isEqualTo(200);
        assertThat(request("binh", "an").status()).isEqualTo(404);
        assertThat(request("an", "binh").status()).as("unblock first").isEqualTo(404);

        block("binh", "an");
        unblock("an", "binh");
        assertThat(request("an", "binh").status()).as("still blocked").isEqualTo(404);
        assertThat(api.send("GET", "/learners/an-page", "binh", null).status()).isEqualTo(200);
        unblock("binh", "an");
        assertThat(list("an")).as("not friends again").isEmpty();
        assertThat(relation(request("binh", "an"))).isEqualTo("SENT");
    }

    @Test
    void hidingDoesNotStopABlockAndBlockingDoesNotStopAnAdministrator() {
        show("binh", false);
        block("an", "binh");
        show("binh", true);
        assertThat(list("an")).containsExactly("binh BLOCKED");
        assertThat(api.send("GET", "/learners/an-page", "binh", null).status()).isEqualTo(404);

        grant("binh", "ADMIN");
        assertThat(api.send("GET", "/learners/an-page", "binh", null).status()).isEqualTo(200);
    }

    @Test
    void findsByAddressAndByWordsOfAName() {
        join("minh", "Đỗ Minh Ánh");
        join("minh-anh", "Hà_100%");
        for (String text : List.of("minh", "MIN", "  minh-page ", "đỗ m", "Minh Á", "minh a\u0301"))
            assertThat(rows(search("an", text))).as(text).contains("Đỗ Minh Ánh NONE");
        for (String text : List.of("inh", "nh-page", "%%%", "___", "\\\\\\", "Hà%10"))
            assertThat(rows(search("an", text))).as(text).isEmpty();
        assertThat(rows(search("an", "hà_1"))).containsExactly("Hà_100% NONE");
        assertThat(rows(search("an", "minh-page")).getFirst()).isEqualTo("Đỗ Minh Ánh NONE");
        assertThat(rows(search("an", "an-page"))).as("oneself").isEmpty();
        request("an", "minh");
        assertThat(rows(search("an", "minh-page"))).containsExactly("Đỗ Minh Ánh SENT");
        for (String text : List.of("", "ab", " ab ", "x".repeat(129)))
            assertThat(search("an", text).status()).as(text).isEqualTo(400);
        assertThat(api.send("GET", "/friends/search", "an", null).status()).isEqualTo(400);

        for (int i = 0; i < 11; i++) join("many" + i, "many");
        assertThat(rows(search("an", "many"))).hasSize(10);
    }

    @Test
    void limitsRequestsAndFriends() {
        for (int i = 0; i < 11; i++) join("u" + i, "u" + i);
        for (int i = 0; i < 10; i++) assertThat(request("an", "u" + i).status()).isEqualTo(200);
        var refused = request("an", "u10");
        assertThat(refused.status()).isEqualTo(429);
        assertThat(list("u10")).isEmpty();
        assertThat(request("an", "u1").status()).as("already sent").isEqualTo(200);

        jdbc.update(
                "INSERT INTO community.friendship (id, requester_id, addressee_id, status, requested_at)"
                        + " SELECT gen_random_uuid(), ?::uuid, gen_random_uuid(), 'ACCEPTED', now()"
                        + " FROM generate_series(1, 200)",
                userId("an"));
        assertThat(accept("u1", "an").error()).isEqualTo("FRIENDS_FULL");
        assertThat(list("u1")).as("the request waits").containsExactly("an RECEIVED");
    }

    @Test
    void tellsOtherModulesWhatAPairIsNow() {
        try (var events = new CommittedEvents<>(context, FriendshipChangedEvent.class)) {
            request("an", "binh");
            remove("binh", "an");
            assertThat(events.all()).as("requests are nobody else's business").isEmpty();
            request("binh", "an");
            remove("an", "binh");
            remove("an", "binh");
            request("an", "binh");
            accept("binh", "an");
            block("an", "binh");
            block("an", "binh");
            block("binh", "an");
            unblock("an", "binh");
            unblock("binh", "an");
            unblock("binh", "an");

            assertThat(
                            events.all().stream()
                                    .map(e -> e.revision() + " " + e.friends() + " " + e.blocked()))
                    .containsExactly(
                            "1 true false",
                            "2 false false",
                            "3 true false",
                            "4 false true",
                            "5 false false");
            assertThat(events.all().stream().map(e -> List.of(e.userId(), e.otherId())).distinct())
                    .hasSize(1);
            assertThat(events.all().stream().map(FriendshipChangedEvent::id).distinct()).hasSize(5);
        }
    }

    @Test
    void showsNothingPrivateAndNeedsASession() {
        request("an", "binh");
        assertThat(api.send("GET", "/friends", "binh", null).data().get(0).propertyNames())
                .containsExactlyInAnyOrder("id", "displayName", "handle", "avatarUrl", "relation");
        String path = "/friends/" + userId("an");
        for (String[] route :
                new String[][] {
                    {"GET", "/friends"},
                    {"GET", "/friends/search?q=minh"},
                    {"GET", path},
                    {"POST", path + "/request"},
                    {"POST", path + "/accept"},
                    {"DELETE", path},
                    {"PUT", path + "/block"},
                    {"DELETE", path + "/block"}
                })
            assertThat(api.send(route[0], route[1], null, null).status())
                    .as(route[0] + " " + route[1])
                    .isEqualTo(401);
        assertThat(api.send("GET", "/friends/not-an-id", "an", null).status()).isEqualTo(400);
    }

    @Test
    void tellsOtherModulesWhoIsAFriendAndWhoIsBlocked() {
        UUID an = UUID.fromString(userId("an"));
        UUID binh = UUID.fromString(userId("binh"));
        UUID chi = UUID.fromString(userId("chi"));
        befriend("an", "binh");
        request("chi", "an");
        assertThat(community.friends(an)).containsExactly(binh);
        assertThat(community.friends(binh)).containsExactly(an);
        assertThat(community.friends(chi)).as("only asked").isEmpty();
        assertThat(community.blocked(an)).isEmpty();

        block("binh", "an");
        assertThat(community.friends(an)).isEmpty();
        assertThat(community.blocked(an)).as("both sides see it").containsExactly(binh);
        assertThat(community.blocked(binh)).containsExactly(an);
    }
}
