package com.bandup.modules.content.lesson;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.common.exception.ApiException;
import com.bandup.modules.content.lesson.dto.request.CreateLessonRequest;
import com.bandup.modules.intake.IntakeTestBase;
import com.bandup.modules.intake.api.IntakeHandler;
import com.bandup.modules.intake.api.dto.IntakeActor;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

/** Lessons sent in packages, with their files. */
class LessonIntakeTest extends IntakeTestBase {
    private static final String LESSONS = "/admin/lessons/";

    @Autowired IntakeHandler<CreateLessonRequest> lessons;

    @BeforeEach
    void clearLessons() {
        jdbc.update("DELETE FROM content.lesson");
    }

    private String upload(String token, String kind, String type) throws IOException {
        var body = JSON.createObjectNode().put("type", "LESSON").put("kind", kind);
        var form = call("POST", "/intake/uploads", token, body.put("contentType", type).toString());
        assertThat(form.status()).as(form.body().toString()).isEqualTo(200);
        return send(form.data(), "moving");
    }

    private static ObjectNode lesson(String page, String transcript, String uploadKey) {
        return LessonApiTestBase.creation(transcript, "VIDEO", uploadKey)
                .put("sourceUrl", "https://example.org/" + page);
    }

    private static ObjectNode packageOf(String ref) {
        return packageOf("LESSON", ref);
    }

    private static UUID uuid(JsonNode item) {
        return UUID.fromString(item.path("id").asString());
    }

    private UUID revision(JsonNode item) {
        return lessons.contents(List.of(uuid(item))).get(uuid(item)).revision();
    }

    private String state(JsonNode item) {
        return lessons.contents(List.of(uuid(item))).get(uuid(item)).state();
    }

    private IntakeActor reviewer() {
        return new IntakeActor(UUID.fromString(userId("reviewer2")), false);
    }

    private JsonNode waiting(String page) throws IOException {
        String token = bulkToken();
        String key = upload(token, "VIDEO", "video/mp4");
        var item =
                item(
                        sent(
                                token,
                                submitted(
                                        with(
                                                packageOf(page),
                                                "one",
                                                lesson(page, "Hello there.", key)))),
                        "one");
        assertThat(item.path("findings")).isEmpty();
        assertThat(state(item)).isEqualTo("IN_REVIEW");
        return item;
    }

    @Test
    void onlyABulkTokenMaySendOrUpload() {
        String token = token("learner", false);
        var request = submitted(with(packageOf("a"), "one", lesson("a", "Hello.", "key")));
        assertThat(call("POST", PACKAGES, token, request.toString()).error())
                .isEqualTo("BULK_TOKEN_REQUIRED");
        String file = "{\"type\":\"LESSON\",\"kind\":\"VIDEO\",\"contentType\":\"video/mp4\"}";
        assertThat(call("POST", "/intake/uploads", token, file).status()).isEqualTo(403);
    }

    @Test
    void goesFromThePackageToLearnersAndBack() throws IOException {
        var item = waiting("a");
        lessons.publish(reviewer(), UUID.randomUUID(), uuid(item), revision(item));
        assertThat(state(item)).isEqualTo("PUBLISHED");
        assertThat(revision(item)).isNull();
        lessons.retract(reviewer(), UUID.randomUUID(), uuid(item), "Sai lời");
        assertThat(state(item)).isEqualTo("ARCHIVED");
    }

    @Test
    void anEditAsksForAnotherLook() throws IOException {
        var item = waiting("a");
        var read = revision(item);
        String path = LESSONS + item.at("/content/contentId").asString();
        var edit = LessonApiTestBase.details("Hello again.");
        assertThat(api.send("PUT", path, "reviewer2", edit.toString()).status()).isEqualTo(200);
        assertThatThrownBy(() -> lessons.publish(reviewer(), UUID.randomUUID(), uuid(item), read))
                .isInstanceOf(ApiException.class);
        assertThat(state(item)).isEqualTo("IN_REVIEW");
        lessons.giveBack(reviewer(), UUID.randomUUID(), uuid(item), revision(item), "Sai lời");
        assertThat(state(item)).isEqualTo("DRAFT");
    }

    @Test
    void anEditorMayPublishItAlone() throws IOException {
        var item = waiting("a");
        String path = LESSONS + item.at("/content/contentId").asString();
        String publish = path + "/publish?revision=";
        var read = revision(item);
        var edit = LessonApiTestBase.details("Hello again.");
        assertThat(api.send("PUT", path, "reviewer2", edit.toString()).status()).isEqualTo(200);
        for (String old : List.of(publish + read, path + "/publish"))
            assertThat(api.send("POST", old, "reviewer2", null).error())
                    .isEqualTo("LESSON_CHANGED");
        assertThat(api.send("POST", publish + revision(item), "reviewer2", null).status())
                .isEqualTo(200);
        assertThat(state(item)).isEqualTo("PUBLISHED");
        assertThat(revision(item)).isNull();
    }

    @Test
    void checksWhatItCanForFree() throws IOException {
        var item = waiting("known");
        lessons.publish(reviewer(), UUID.randomUUID(), uuid(item), revision(item));
        String token = token("admin", true);
        var request = submitted(packageOf("a"));
        with(request, "silent", lesson("silent", "", "key"));
        with(request, "copy", lesson("known", "Hello.", "key"));
        with(request, "one", lesson("new", "Hello.", "key"));
        with(request, "two", lesson("new", "Hello.", "key"));
        var checked = call("POST", "/intake/check", token, request.toString()).data();
        assertThat(checked.at("/items/0/accepted").asBoolean()).isFalse();
        assertThat(finding(checked.path("items").get(0))).isEqualTo("LESSON_INCOMPLETE");
        assertThat(finding(checked.path("items").get(1))).isEqualTo("DUPLICATE");
        assertThat(finding(checked.path("items").get(2))).isEmpty();
        assertThat(finding(checked.path("items").get(3))).isEqualTo("DUPLICATE_IN_PACKAGE");

        var draft = with(packageOf("b"), "gone", lesson("gone", "", "nothing-here"));
        var gone = item(sent(token, draft), "gone");
        assertThat(gone.path("findings").valueStream().map(one -> one.path("code").asString()))
                .containsExactly("UPLOAD_MISSING", "LESSON_INCOMPLETE");
    }

    @Test
    void sayingItTwiceGivesOneLesson() throws IOException {
        String token = bulkToken();
        String key = upload(token, "VIDEO", "video/mp4");
        String poster = upload(token, "POSTER", "image/png");
        var data = lesson("a", "Hello.", key).put("posterUploadKey", poster);
        var sent = sent(token, submitted(with(packageOf("a"), "one", data)));
        var files = LessonApiTestBase.files();
        jdbc.update("UPDATE intake.item SET state = 'PENDING', findings = '[]'");
        packageJob.run(uuid(sent));
        done(token, sent.path("id").asString());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM content.lesson", Integer.class))
                .isEqualTo(1);
        assertThat(LessonApiTestBase.files()).isEqualTo(files);
    }
}
