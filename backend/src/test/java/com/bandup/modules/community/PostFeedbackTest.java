package com.bandup.modules.community;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient;
import com.bandup.modules.community.service.PostViewService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

class PostFeedbackTest extends PostTestBase {
    @Autowired PostViewService viewing;

    private String post;
    private String path;

    @BeforeEach
    void write() {
        post = published("an", article("Bài để mọi người thả tim"));
        path = "/blog/posts/" + post;
    }

    private int react(String user, String type) {
        return api.send("PUT", path + "/reaction", user, "{\"type\":\"" + type + "\"}").status();
    }

    private String reactions() {
        return ok(open(null, slug(post))).path("reactions").toString();
    }

    private static List<Integer> together(List<Callable<Integer>> calls) throws Exception {
        List<Integer> statuses = new ArrayList<>();
        try (var pool = Executors.newFixedThreadPool(calls.size())) {
            for (var result : pool.invokeAll(calls)) statuses.add(result.get());
        }
        return statuses;
    }

    @Test
    void everyoneHasOneReaction() {
        react("binh", "LIKE");
        react("binh", "INSIGHTFUL");
        react("chi", "LOVE");
        assertThat(reactions()).isEqualTo("{\"like\":0,\"love\":1,\"insightful\":1}");
        var mine = ok(api.send("GET", path + "/me", "binh", null));
        assertThat(mine.path("reaction").asString()).isEqualTo("INSIGHTFUL");
        assertThat(mine.path("own").asBoolean()).isFalse();
        ok(api.send("DELETE", path + "/reaction", "binh", null));
        ok(api.send("DELETE", path + "/reaction", "binh", null));
        assertThat(ok(api.send("GET", path + "/me", "binh", null)).path("reaction").isNull())
                .isTrue();
        assertThat(
                        ok(api.send("GET", "/blog/posts", null, null))
                                .get(0)
                                .path("reactionCount")
                                .asInt())
                .isEqualTo(1);
        assertThat(react(null, "LIKE")).isEqualTo(401);
        assertThat(react("binh", "ANGRY")).isEqualTo(400);
    }

    @Test
    void quickClicksNeitherFailNorCountTwice() throws Exception {
        List<Callable<Integer>> clicks = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            String type = i % 2 == 0 ? "LIKE" : "LOVE";
            clicks.add(() -> react("binh", type));
            clicks.add(() -> api.send("PUT", path + "/saved", "binh", null).status());
        }
        assertThat(together(clicks)).containsOnly(200);
        assertThat(reactions())
                .isIn(
                        "{\"like\":1,\"love\":0,\"insightful\":0}",
                        "{\"like\":0,\"love\":1,\"insightful\":0}");
        assertThat(ok(api.send("GET", "/my/saved-posts", "binh", null))).hasSize(1);
    }

    @Test
    void savedArticlesFollowWhatIsPublic() {
        String second = published("an", article("Bài thứ hai để dành"));
        ok(api.send("PUT", path + "/saved", "binh", null));
        ok(api.send("PUT", "/blog/posts/" + second + "/saved", "binh", null));
        assertThat(ok(api.send("GET", "/my/saved-posts", "binh", null)).findValuesAsString("title"))
                .containsExactly("Bài thứ hai để dành", "Bài để mọi người thả tim");
        assertThat(ok(api.send("GET", "/my/saved-posts", "an", null))).isEmpty();
        ok(note("reviewer", second, "remove"));
        assertThat(ok(api.send("GET", "/my/saved-posts", "binh", null))).hasSize(1);
        ok(api.send("DELETE", path + "/saved", "binh", null));
        assertThat(ok(api.send("GET", "/my/saved-posts", "binh", null))).isEmpty();
    }

    @Test
    void whatIsNotPublicTakesNoFeedback() {
        String draft = create("an");
        for (String user : List.of("an", "binh")) {
            assertThat(api.send("PUT", "/blog/posts/" + draft + "/saved", user, null).status())
                    .isEqualTo(404);
            assertThat(api.send("GET", "/blog/posts/" + draft + "/me", user, null).status())
                    .isEqualTo(404);
            assertThat(view(user, null, "b", draft)).isEqualTo(404);
        }
    }

    @Test
    void theAuthorIsLinkedOnlyWhileVisible() {
        assertThat(ok(api.send("GET", path + "/me", "binh", null)).at("/author/handle").isNull())
                .isTrue();
        jdbc.update(
                "UPDATE identity.app_user SET handle = 'an-page', visible = true WHERE auth_user_id = 'an'");
        assertThat(ok(api.send("GET", path + "/me", "binh", null)).at("/author/handle").asString())
                .isEqualTo("an-page");
        ok(api.send("PUT", "/friends/" + userId("binh") + "/block", "an", null));
        assertThat(ok(api.send("GET", path + "/me", "binh", null)).at("/author/handle").isNull())
                .isTrue();
    }

    private int view(String user, String address, String browser, String id) {
        var request =
                HttpRequest.newBuilder(
                                URI.create(
                                        "http://localhost:"
                                                + api.port()
                                                + "/api/v1/blog/posts/"
                                                + id
                                                + "/views"))
                        .POST(HttpRequest.BodyPublishers.noBody())
                        .header("Origin", ApiClient.ORIGIN)
                        .header("User-Agent", browser)
                        .header("X-XSRF-TOKEN", "fixture")
                        .header(
                                "Cookie",
                                (user == null ? "" : "bandup.session_token=" + user + "; ")
                                        + "XSRF-TOKEN=fixture");
        if (address != null) request.header("X-Bandup-Client-Ip", address);
        try {
            return HttpClient.newHttpClient()
                    .send(request.build(), HttpResponse.BodyHandlers.discarding())
                    .statusCode();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private int views() {
        return ok(open(null, slug(post))).path("viewCount").asInt();
    }

    @Test
    void everyoneCountsOnceADay() throws Exception {
        for (int i = 0; i < 3; i++) {
            assertThat(view("binh", "203.0.113.7", "b", post)).isEqualTo(200);
            assertThat(view(null, "203.0.113.7", "b", post)).isEqualTo(200);
        }
        assertThat(views()).isEqualTo(2);
        view(null, "203.0.113.7", "another browser", post);
        view(null, "203.0.113.8", "b", post);
        view("an", "203.0.113.9", "b", post);
        view(null, null, "b", post);
        assertThat(views()).as("not the author, not without an address").isEqualTo(4);

        List<Callable<Integer>> reloads = new ArrayList<>();
        for (int i = 0; i < 10; i++) reloads.add(() -> view("chi", null, "b", post));
        assertThat(together(reloads)).containsOnly(200);
        assertThat(views()).isEqualTo(5);

        var stats = ok(api.send("GET", MY + post + "/stats", "an", null));
        assertThat(stats.path("viewCount").asInt()).isEqualTo(5);
        assertThat(stats.path("days")).hasSize(30);
        assertThat(stats.path("days").get(29).path("views").asInt()).isEqualTo(5);
        assertThat(api.send("GET", MY + post + "/stats", "binh", null).status()).isEqualTo(404);
    }

    @Test
    void nobodyCanTellWhoReadWhat() {
        view("binh", null, "b", post);
        view(null, "203.0.113.7", "b", post);
        String rows = jdbc.queryForList("SELECT * FROM community.post_view").toString();
        assertThat(rows).doesNotContain(userId("binh"), "cb007107", "203.0.113.7");
        // The next day the key and the rows are gone, the numbers stay.
        viewing.forget(Instant.now().plus(Duration.ofDays(1)));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM community.post_view", Integer.class))
                .isZero();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM community.post_view_key", Integer.class))
                .isZero();
        assertThat(views()).isEqualTo(2);
    }

    @Test
    void aViewNeedsTheRightOriginAndToken() {
        assertThat(
                        api.send(
                                        "POST",
                                        path + "/views",
                                        null,
                                        null,
                                        "https://evil.test",
                                        "fixture")
                                .status())
                .isEqualTo(403);
        assertThat(api.send("POST", path + "/views", null, null, ApiClient.ORIGIN, null).status())
                .isEqualTo(403);
    }
}
