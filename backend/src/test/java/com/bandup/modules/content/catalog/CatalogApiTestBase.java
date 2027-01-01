package com.bandup.modules.content.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient;
import com.bandup.ApiClient.Reply;
import com.bandup.FastJobPolling;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.ai.AiServer;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.infrastructure.storage.StorageStack;
import com.bandup.modules.content.api.ContentApi;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * The running application with real Postgres and MinIO, shared by the catalog tests. The cookie is
 * the user's name, or "name.nomfa" and "name.old" for a session that cannot use ADMIN; "reviewer"
 * and "reviewer2" may review content, everyone else is a learner.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(FastJobPolling.class)
public abstract class CatalogApiTestBase {
    protected static final JsonMapper JSON = JsonMapper.shared();
    protected static final String TESTS = "/my/tests";
    protected static final String ADMIN_TESTS = "/admin/tests";

    /** Lives here because a second context would drop this one's database. */
    protected static final AiServer AI = new AiServer();

    /** Speaks the same way as ai-service and has the same key. */
    protected static final AiServer AVATARS = new AiServer();

    @Value("${local.server.port}")
    int port;

    @MockitoBean protected BetterAuthAdapter auth;
    @Autowired protected JdbcTemplate jdbc;
    @Autowired protected ContentApi content;
    protected ApiClient api;

    @DynamicPropertySource
    static void stack(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "exam_catalog");
        registry.add("STORAGE_ENDPOINT", StorageStack::endpoint);
        registry.add("STORAGE_PUBLIC_URL", StorageStack::publicUrl);
        registry.add("STORAGE_BUCKET", () -> StorageStack.BUCKET);
        registry.add("STORAGE_ACCESS_KEY", () -> StorageStack.ACCESS_KEY);
        registry.add("STORAGE_SECRET_KEY", () -> StorageStack.SECRET_KEY);
        registry.add("bandup.speaking.answers.read-aloud", () -> true);
        registry.add("bandup.ai.url", AI::url);
        registry.add("bandup.ai.service-key", () -> AiServer.KEY);
        registry.add("bandup.avatar.url", AVATARS::url);
        registry.add("bandup.avatar.service-key", () -> AiServer.KEY);
        // Tests end hanging gradings, send reminders and end league weeks themselves.
        registry.add("bandup.grading.timeout-interval", () -> "P1D");
        registry.add("bandup.content.import-interval", () -> "P1D");
        registry.add("bandup.reminders.interval", () -> "P1D");
        registry.add("bandup.intake.upkeep-interval", () -> "P1D");
        registry.add("bandup.league.interval", () -> "P1D");
        // Tests of mock exams let their time pass themselves.
        registry.add("bandup.mock-exam.clock-interval", () -> "P1D");
        // It asks every service each minute, and stand-ins count their calls.
        registry.add("bandup.monitor.interval", () -> "P1D");
        // Tests of the speaking room clean up themselves.
        registry.add("bandup.speaking.upkeep-interval", () -> "P1D");
        registry.add("bandup.speaking.queue.tick", () -> "P1D");
        registry.add("bandup.speaking.retention-interval", () -> "P1D");
        // Tests of word sounds run the job themselves.
        registry.add("bandup.vocabulary.sound-interval", () -> "P1D");
        // Tests of sentence practice compare with content themselves.
        registry.add("bandup.listening.reconcile-interval", () -> "P1D");
        registry.add("jobrunr.background-job-server.poll-interval-in-seconds", () -> "5");
        registry.add("jobrunr.jobs.retry-back-off-time-seed", () -> "1");
    }

    @BeforeEach
    void signIn() {
        for (String table :
                List.of(
                        "question_flag",
                        "lesson",
                        "media_asset",
                        "question",
                        "question_group",
                        "section",
                        "running_ai_work",
                        "import_job",
                        "generation_audio",
                        "generation_job",
                        "generation_try",
                        "import_file")) jdbc.update("DELETE FROM content." + table);
        jdbc.update("UPDATE content.test SET derived_from_test_id = NULL, intake_item_id = NULL");
        jdbc.update("DELETE FROM content.test");
        jdbc.update("DELETE FROM control.feature_person");
        jdbc.update("UPDATE control.feature SET level = 'EVERYONE'");
        limit("SPEECH_HOURS", 2);
        limit("SPEECH_PAID_USD", 10);
        limit("SPEECH_PAID_SHADOWING_USD", 7);
        limit("SPEECH_PAID_FREE_USD", 10);
        jdbc.update("DELETE FROM identity.user_role");
        jdbc.update("DELETE FROM identity.learner_profile");
        jdbc.update("DELETE FROM identity.app_user");
        api = new ApiClient(port);
        when(auth.verify(anyString()))
                .thenAnswer(call -> {
                    String cookie = call.getArgument(0);
                    String id = cookie.split("\\.")[0];
                    return new BetterAuthAdapter.Result(
                            id,
                            id,
                            id + "@example.test",
                            Instant.now().minus(Duration.ofHours(cookie.endsWith(".old") ? 13 : 0)),
                            !cookie.endsWith(".nomfa"),
                            null);
                });
        for (String reviewer : List.of("reviewer", "reviewer2"))
            grant(reviewer, "CONTENT_REVIEWER");
    }

    /** Who may use a feature; signIn opens everything again. */
    protected void level(String feature, String level) {
        jdbc.update("UPDATE control.feature SET level = ? WHERE code = ?", level, feature);
    }

    /** A setting of the control module; signIn sets those of speech back. */
    protected void limit(String setting, int amount) {
        jdbc.update("UPDATE control.setting SET amount = ? WHERE code = ?", amount, setting);
    }

    /** As if the month had used up both keys of Azure Speech. */
    protected void noSpeechLeft() {
        limit("SPEECH_HOURS", 0);
        limit("SPEECH_PAID_USD", 0);
    }

    protected void choose(String feature, String user) {
        jdbc.update(
                "INSERT INTO control.feature_person (id, feature_code, user_id, created_by, created_at, updated_at)"
                        + " VALUES (gen_random_uuid(), ?, ?::uuid, gen_random_uuid(), now(), now())",
                feature,
                userId(user));
    }

    protected String userId(String user) {
        return api.send("GET", "/auth/me", user, null).data().path("id").asString();
    }

    protected void grant(String user, String role) {
        jdbc.update(
                "INSERT INTO identity.user_role (user_id, role_id, granted_at)"
                        + " SELECT ?::uuid, id, now() FROM identity.role WHERE code = ?",
                userId(user),
                role);
    }

    /** Takes away the role every account starts with. */
    protected void forbidWriting(String user) {
        jdbc.update("DELETE FROM identity.user_role WHERE user_id = ?::uuid", userId(user));
    }

    protected static ObjectNode json(Object request) {
        return JSON.valueToTree(request);
    }

    /** Saves a new draft and returns the response data. */
    protected JsonNode draft(JsonNode request) {
        var reply = api.send("POST", TESTS, "reviewer", request.toString());
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return reply.data();
    }

    /** Stores a test in any state; publishing itself is tested in TestPublishingTest. */
    protected String stored(JsonNode request, String status) {
        String id = draft(request).path("id").asString();
        jdbc.update(
                "UPDATE content.test SET status = ?, published_at = clock_timestamp() WHERE id = ?::uuid",
                status,
                id);
        return id;
    }

    /** Gives {@code user} this many empty drafts, without the API. */
    protected void addDrafts(String user, int count) {
        jdbc.update(
                "INSERT INTO content.test (id, exam_code, kind, title, status, source_type,"
                        + " created_by, created_at, updated_at)"
                        + " SELECT gen_random_uuid(), 'VSTEP', 'PART', 'Draft ' || n, 'DRAFT',"
                        + " 'COMMUNITY', ?::uuid, now(), now() FROM generate_series(1, ?) n",
                userId(user),
                count);
    }

    /** Every part of a test, as learners get it. */
    protected JsonNode paper(String id) {
        var sections =
                jdbc.queryForList(
                        "SELECT id FROM content.section WHERE test_id = ?::uuid", UUID.class, id);
        return JSON.valueToTree(content.paper(UUID.fromString(id), new HashSet<>(sections)));
    }

    /** Saves on top of the current version. */
    protected Reply put(String id, JsonNode request) {
        return put(id, read(id).path("editVersion").asInt(0), request);
    }

    protected Reply put(String id, int editVersion, JsonNode request) {
        return api.send("PUT", version(id, editVersion), "reviewer", request.toString());
    }

    protected static String version(String id, int editVersion) {
        return TESTS + "/" + id + "?editVersion=" + editVersion;
    }

    protected JsonNode read(String id) {
        return api.send("GET", TESTS + "/" + id, "reviewer", null).data();
    }

    /** Gets a signed form as {@code user}, sends the file and returns its upload key. */
    protected String upload(String user, String kind, String type, String text) throws IOException {
        var reply =
                api.send(
                        "POST",
                        TESTS + "/uploads",
                        user,
                        "{\"kind\":\"" + kind + "\",\"contentType\":\"" + type + "\"}");
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return send(reply.data(), text);
    }

    /** Posts a file with a signed form and returns its key. */
    protected static String send(JsonNode form, String text) throws IOException {
        return send(form, text.getBytes());
    }

    protected static String send(JsonNode form, byte[] file) throws IOException {
        Map<String, String> fields = new HashMap<>();
        form.path("fields")
                .properties()
                .forEach(f -> fields.put(f.getKey(), f.getValue().asString()));
        var upload =
                new ObjectStorage.Upload(
                        form.path("key").asString(),
                        form.path("url").asString(),
                        fields,
                        Instant.parse(form.path("expiresAt").asString()));
        assertThat(ObjectStorageTest.post(upload, file).status()).isEqualTo(204);
        return upload.key();
    }

    /** Uploads every file a complete test needs and attaches it. */
    protected ObjectNode withMedia(ObjectNode request) throws IOException {
        for (var section : request.path("sections")) {
            if (section.path("partCode").asString().startsWith("LISTENING"))
                attach(section, "AUDIO", upload("reviewer", "AUDIO", "audio/mpeg", "sound"));
            for (var group : section.path("groups"))
                if (group.path("questionType").asString().equals("DIAGRAM_LABELING"))
                    attach(group, "IMAGE", upload("reviewer", "IMAGE", "image/png", "pixels"));
        }
        return request;
    }

    protected static void attach(JsonNode owner, String kind, String uploadKey) {
        media(owner).addObject().put("kind", kind).put("uploadKey", uploadKey);
    }

    protected static ArrayNode media(JsonNode owner) {
        return (ArrayNode) owner.path("media");
    }

    protected int count(String table) {
        return jdbc.queryForObject("SELECT count(*) FROM content." + table, Integer.class);
    }

    /** Names of the audio files in the permanent folder. */
    protected static List<String> stored() {
        return StorageStack.run(
                        "sh", "-c", "ls /data/bandup-media/media/content-audio 2>/dev/null || true")
                .lines()
                .sorted()
                .toList();
    }

    protected static String unknownId() {
        return UUID.randomUUID().toString();
    }
}
