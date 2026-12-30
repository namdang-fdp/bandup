package com.bandup.modules.community;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.infrastructure.storage.StorageStack;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;

class BlogTest extends PostTestBase {
    private List<String> search(String text) {
        return titles("?q=" + URLEncoder.encode(text, StandardCharsets.UTF_8));
    }

    /** Other classes leave pictures in the storage, which all of them share. */
    @BeforeEach
    void emptyPictures() {
        StorageStack.run("rm", "-rf", "/data/bandup-media/media/post-image");
    }

    private static String files() {
        return StorageStack.run(
                "sh", "-c", "ls /data/bandup-media/media/post-image 2>/dev/null | wc -l");
    }

    @Test
    void findsArticlesWithoutAccents() {
        published("an", article("Từ vựng chủ đề Môi trường", "Đốt rác gây ô nhiễm. " + words(20)));
        published("an", article("Khung bài luận bốn đoạn"));
        assertThat(search("moi truong")).containsExactly("Từ vựng chủ đề Môi trường");
        assertThat(search("MÔI TRƯỜNG dot rac")).containsExactly("Từ vựng chủ đề Môi trường");
        assertThat(search("kinh nghiem")).as("tags count").hasSize(2);
        assertThat(search("moi truong khung")).as("all words").isEmpty();
        assertThat(search("%")).isEmpty();
        assertThat(search("  ")).hasSize(2);
        String other = create("an");
        ok(save("an", other, article("Bản nháp về Môi trường")));
        assertThat(search("ban nhap")).isEmpty();
    }

    @Test
    void filtersAndPages() {
        var tagged = article("Bài có hai thẻ này");
        tagged.putArray("tagIds").add(EXPERIENCE).add(VSTEP);
        published("an", article("Bài thứ nhất của an"));
        published("binh", tagged);
        assertThat(titles("?tag=vstep")).containsExactly("Bài có hai thẻ này");
        assertThat(titles("?tag=kinh-nghiem-thi"))
                .containsExactly("Bài có hai thẻ này", "Bài thứ nhất của an");
        assertThat(titles("?tag=khong-co")).isEmpty();
        assertThat(titles("?authorId=" + userId("an"))).containsExactly("Bài thứ nhất của an");
        assertThat(titles("?size=1&page=1")).containsExactly("Bài thứ nhất của an");
        var reply = api.send("GET", "/blog/posts?size=1", null, null);
        assertThat(reply.body().at("/meta/total").asInt()).isEqualTo(2);
        assertThat(api.send("GET", "/blog/posts?size=500", null, null).status()).isEqualTo(400);
        assertThat(api.send("GET", "/blog/posts?tag=%27", null, null).status()).isEqualTo(400);
    }

    @Test
    void anArticleShowsItsAuthorTagsAndRelatives() {
        String id = published("an", article("Bài chính để mở"));
        published("binh", article("Bài liên quan tới nó"));
        var other = article("Bài không cùng thẻ nào");
        other.putArray("tagIds").add(VSTEP);
        published("binh", other);
        var read = ok(open(null, slug(id)));
        assertThat(read.at("/summary/authorName").asString()).isEqualTo("an");
        assertThat(read.at("/summary/tags/0/slug").asString()).isEqualTo("kinh-nghiem-thi");
        assertThat(read.at("/summary/excerpt").asString()).startsWith("Mỗi ngày").endsWith("…");
        assertThat(read.at("/related").findValuesAsString("title"))
                .containsExactly("Bài liên quan tới nó");
        assertThat(read.toString()).as("no ids of people").doesNotContain(userId("an"));
        assertThat(open("an", slug(id)).data()).as("the same for everyone").isEqualTo(read);
    }

    @Test
    void addressesAreUniqueAndNeverGoToSomeoneElse() throws Exception {
        String first = published("an", article("Trùng tên với nhau"));
        String second = published("binh", article("Trùng tên với nhau"));
        assertThat(slug(first)).isEqualTo("trung-ten-voi-nhau");
        assertThat(slug(second)).isEqualTo("trung-ten-voi-nhau-2");
        ok(save("binh", second, article("Đã đổi sang tên khác")));
        ok(publish("reviewer", second, submit("binh", second)));
        String third = published("binh", article("Trùng tên với nhau"));
        assertThat(slug(third)).isEqualTo("trung-ten-voi-nhau-3");
        assertThat(ok(open(null, "Trung-Ten-voi-nhau-2")).at("/summary/id").asString())
                .isEqualTo(second);
        assertThat(slug(published("an", article("!!! ??? ... !!!")))).isEqualTo("bai-viet");

        // Two reviewers publish articles of the same name at the same moment.
        List<Callable<Integer>> both =
                IntStream.range(0, 3)
                        .mapToObj(i -> create("an" + i))
                        .map(id -> {
                            String author =
                                    IntStream.range(0, 3)
                                            .mapToObj(i -> "an" + i)
                                            .filter(user ->
                                                    api.send("GET", MY + id, user, null).status()
                                                            == 200)
                                            .findFirst()
                                            .orElseThrow();
                            ok(save(author, id, article("Đăng cùng một lúc")));
                            String submission = submit(author, id);
                            return (Callable<Integer>)
                                    () -> publish("reviewer", id, submission).status();
                        })
                        .toList();
        try (var pool = Executors.newFixedThreadPool(3)) {
            for (var status : pool.invokeAll(both)) assertThat(status.get()).isEqualTo(200);
        }
        assertThat(
                        jdbc.queryForList(
                                "SELECT slug FROM community.post WHERE slug LIKE 'dang-cung%' ORDER BY slug",
                                String.class))
                .containsExactly("dang-cung-mot-luc", "dang-cung-mot-luc-2", "dang-cung-mot-luc-3");
    }

    @Test
    void threeArticlesCanBeFeatured() {
        String last = null;
        for (int i = 0; i < 4; i++) {
            last = published("an" + i, article("Bài nổi bật số " + i));
            var reply = api.send("PUT", ADMIN + last + "/featured", "reviewer", "{\"on\":true}");
            if (i < 3) ok(reply);
            else assertThat(reply.error()).isEqualTo("TOO_MANY_FEATURED");
        }
        assertThat(titles("?featured=true")).hasSize(3);
        assertThat(titles("?featured=false")).containsExactly("Bài nổi bật số 3");
        String first =
                jdbc.queryForObject(
                        "SELECT id::text FROM community.post WHERE slug = 'bai-noi-bat-so-0'",
                        String.class);
        ok(note("reviewer", first, "remove"));
        ok(api.send("PUT", ADMIN + last + "/featured", "reviewer", "{\"on\":true}"));
        assertThat(titles("?featured=true")).hasSize(3).doesNotContain("Bài nổi bật số 0");
    }

    @Test
    void reviewersKeepTheTags() {
        published("an", article("Bài mang một thẻ"));
        var tag = ok(api.send("POST", "/admin/blog/tags", "reviewer", "{\"name\":\"Ngữ pháp\"}"));
        assertThat(tag.path("slug").asString()).isEqualTo("ngu-phap");
        assertThat(
                        api.send("POST", "/admin/blog/tags", "reviewer", "{\"name\":\"Ngữ pháp\"}")
                                .error())
                .isEqualTo("TAG_EXISTS");
        assertThat(api.send("POST", "/admin/blog/tags", "an", "{\"name\":\"Khác\"}").status())
                .isEqualTo(403);
        String path = "/admin/blog/tags/" + tag.path("id").asString();
        assertThat(
                        ok(api.send("PUT", path, "reviewer", "{\"name\":\"Ngữ pháp B2\"}"))
                                .path("slug")
                                .asString())
                .isEqualTo("ngu-phap");
        var tags = ok(api.send("GET", "/blog/tags", null, null));
        assertThat(tags.get(0).path("slug").asString()).isEqualTo("kinh-nghiem-thi");
        assertThat(tags.get(0).path("posts").asInt()).isEqualTo(1);

        var post = article("Bài mang thẻ bị xoá");
        post.putArray("tagIds").add(tag.path("id").asString());
        String id = published("an", post);
        ok(api.send("DELETE", path, "reviewer", null));
        ok(api.send("DELETE", path, "reviewer", null));
        assertThat(ok(open(null, slug(id))).at("/summary/tags")).isEmpty();
        assertThat(ok(api.send("GET", MY + id, "an", null)).path("problems").toString())
                .contains("TAG_MISSING");
    }

    @Test
    void picturesLoseTheirPlaceAndFollowTheArticle() throws Exception {
        String id = create("an");
        var inText = picture("an", id, photo());
        var cover = picture("an", id, photo());
        var unused = picture("an", id, photo());
        assertThat(inText.path("width").asInt()).isEqualTo(120);
        String file = ObjectStorageTest.get(inText.path("url").asString()).text();
        assertThat(file).isNotBlank().doesNotContain("GPS");

        var post = article("Bài có ảnh minh hoạ").put("coverImageId", cover.path("id").asString());
        var node =
                post.withArray("/content/content")
                        .addObject()
                        .put("type", "image")
                        .putObject("attrs");
        node.put("imageId", inText.path("id").asString()).put("alt", "Bảng điểm");
        ok(save("an", id, post));
        String imageId = inText.path("id").asString();
        assertThat(image(imageId).statusCode()).as("draft").isEqualTo(404);
        String submission = submit("an", id);
        assertThat(image(imageId).statusCode()).as("in review").isEqualTo(404);
        ok(publish("reviewer", id, submission));

        var redirect = image(imageId);
        assertThat(redirect.statusCode()).isEqualTo(302);
        assertThat(redirect.headers().firstValue("Cache-Control")).hasValue("max-age=300, public");
        assertThat(
                        ObjectStorageTest.get(
                                        redirect.headers().firstValue("Location").orElseThrow())
                                .text())
                .isEqualTo(file);
        assertThat(image(cover.path("id").asString()).statusCode()).isEqualTo(302);
        assertThat(image(unused.path("id").asString()).statusCode()).isEqualTo(404);
        assertThat(image(UUID.randomUUID().toString()).statusCode()).isEqualTo(404);
        var read = ok(open(null, slug(id)));
        assertThat(read.path("pictures")).hasSize(2);
        assertThat(read.at("/summary/cover/url").asString())
                .isEqualTo("/api/v1/blog/images/" + cover.path("id").asString());
        assertThat(files().strip()).as("the unused one is gone").isEqualTo("2");

        ok(note("reviewer", id, "remove"));
        assertThat(image(imageId).statusCode()).as("removed").isEqualTo(404);
        ok(api.send("DELETE", MY + id, "an", null));
        assertThat(files().strip()).isEqualTo("0");
    }

    @Test
    void refusesOtherFilesAndPicturesOfOthers() throws Exception {
        String id = create("an");
        String svg = uploaded("an", id, "<svg onload=alert(1)>".getBytes());
        assertThat(add("an", id, svg).error()).isEqualTo("PICTURE_REFUSED");
        String upload = uploaded("an", id, photo());
        String other = create("binh");
        assertThat(add("binh", other, upload).status()).isEqualTo(403);
        assertThat(add("an", other, upload).status()).isEqualTo(404);
        String own = ok(add("an", id, upload)).path("id").asString();
        assertThat(save("binh", other, article("Mượn ảnh của an").put("coverImageId", own)).error())
                .isEqualTo("CONTENT_REFUSED");
    }
}
