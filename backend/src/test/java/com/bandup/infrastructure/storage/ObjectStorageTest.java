package com.bandup.infrastructure.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import okhttp3.MediaType;
import okhttp3.MultipartBody;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.RequestBody;

public class ObjectStorageTest {
    private static final String UUID_PATTERN = "[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}";
    private static final UploadPolicy AUDIO =
            new UploadPolicy("test-audio", Set.of("audio/webm"), 10);
    private static final OkHttpClient HTTP = StorageStack.http();

    private final UUID owner = UUID.randomUUID();
    private final ObjectStorage storage =
            storage(StorageStack.endpoint(), StorageStack.SECRET_KEY, Clock.systemUTC());

    @Test
    void uploadsThroughTheProxy() throws IOException {
        var upload = storage.presignUpload(AUDIO, owner, "audio/webm");
        assertThat(upload.key()).matches("tmp/test-audio/" + owner + "/" + UUID_PATTERN);
        assertThat(upload.url()).isEqualTo(StorageStack.publicUrl() + "/bandup-media");
        assertThat(upload.expiresAt())
                .isCloseTo(Instant.now().plusSeconds(600), within(5, ChronoUnit.SECONDS));
        assertThat(post(upload, new byte[10]).status()).isEqualTo(204);
    }

    @Test
    void remembersDeletedAccountsOutsideTheDatabase() {
        storage.noteErasure(owner);
        storage.noteErasure(owner);
        assertThat(storage.erasures()).containsOnlyOnce(owner);
    }

    @Test
    void rejectsOversizeAndEmptyFiles() throws IOException {
        var upload = storage.presignUpload(AUDIO, owner, "audio/webm");
        var oversize = post(upload, new byte[11]);
        assertThat(oversize.status()).isEqualTo(400);
        assertThat(oversize.text()).contains("EntityTooLarge");
        assertThat(post(upload, new byte[0]).status()).isEqualTo(400);
    }

    @Test
    void rejectsChangedTypeOrKey() throws IOException {
        var upload = storage.presignUpload(AUDIO, owner, "audio/webm");
        var otherKey = "tmp/test-audio/" + UUID.randomUUID() + "/" + UUID.randomUUID();
        assertThat(post(with(upload, "Content-Type", "text/html"), new byte[5]).status())
                .isEqualTo(403);
        assertThat(post(with(upload, "key", otherKey), new byte[5]).status()).isEqualTo(403);
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "text/html", ";audio/webm"})
    void rejectsUnlistedType(String type) {
        assertFails(CommonError.INVALID_REQUEST, () -> storage.presignUpload(AUDIO, owner, type));
    }

    @Test
    void acceptsRecorderTypeWithParameters() throws IOException {
        var upload = storage.presignUpload(AUDIO, owner, "Audio/WebM;codecs=opus");
        assertThat(upload.fields()).containsEntry("Content-Type", "audio/webm");
        assertThat(post(upload, new byte[5]).status()).isEqualTo(204);
    }

    @Test
    void rejectsExpiredForm() throws IOException {
        var past = Clock.offset(Clock.systemUTC(), Duration.ofMinutes(-11));
        var upload =
                storage(StorageStack.endpoint(), StorageStack.SECRET_KEY, past)
                        .presignUpload(AUDIO, owner, "audio/webm");
        assertThat(post(upload, new byte[5]).status()).isEqualTo(403);
    }

    @Test
    void failsClosedWithoutKeys() {
        var unconfigured = storage(StorageStack.endpoint(), "", Clock.systemUTC());
        assertFails(
                CommonError.STORAGE_UNAVAILABLE,
                () -> unconfigured.presignUpload(AUDIO, owner, "audio/webm"));
        assertFails(
                CommonError.STORAGE_UNAVAILABLE,
                () -> unconfigured.promote(AUDIO, owner, uploadKey(owner)));
        assertFails(
                CommonError.STORAGE_UNAVAILABLE,
                () -> unconfigured.presignRead(mediaKey(), Duration.ofMinutes(1)));
        assertFails(CommonError.STORAGE_UNAVAILABLE, () -> unconfigured.delete(mediaKey()));
    }

    @Test
    void policyRejectsUnusableLimits() {
        for (ThrowingCallable policy :
                new ThrowingCallable[] {
                    () -> new UploadPolicy("../x", Set.of("audio/webm"), 1),
                    () -> new UploadPolicy("audio", Set.of(), 1),
                    () -> new UploadPolicy("audio", Set.of("audio/webm"), 0)
                }) {
            assertThatThrownBy(policy).isInstanceOf(IllegalArgumentException.class);
        }
    }

    @Test
    void promotesAndReadsBackThroughTheProxy() throws IOException {
        var stored = storage.promote(AUDIO, owner, uploaded("0123456789"));
        assertThat(stored.key()).matches("media/test-audio/" + UUID_PATTERN);
        assertThat(stored.contentType()).isEqualTo("audio/webm");
        assertThat(stored.size()).isEqualTo(10);

        var url = storage.presignRead(stored.key(), Duration.ofMinutes(1));
        assertThat(url).startsWith(StorageStack.publicUrl() + "/bandup-media/" + stored.key());
        assertThat(get(url)).isEqualTo(new Reply(200, "0123456789"));
        var internal = storage.presignInternalRead(stored.key(), Duration.ofMinutes(1));
        assertThat(internal).startsWith(StorageStack.endpoint() + "/bandup-media/" + stored.key());
        assertThat(get(internal)).isEqualTo(new Reply(200, "0123456789"));
        var part = new Request.Builder().url(url).header("Range", "bytes=0-1").build();
        assertThat(send(part)).isEqualTo(new Reply(206, "01"));
    }

    @Test
    void ourServicesWriteThroughALink() {
        String key = ObjectStorage.newKey("test-audio");
        String link = storage.presignInternalWrite(key, Duration.ofMinutes(1));
        assertThat(link).startsWith(StorageStack.endpoint() + "/bandup-media/" + key);
        put(link, "0123456789");
        assertThat(content(storage.presignRead(key, Duration.ofMinutes(1))))
                .isEqualTo("0123456789");
        assertThatThrownBy(
                        () -> storage.presignInternalWrite(uploadKey(owner), Duration.ofMinutes(1)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsAnotherOwner() throws IOException {
        var key = uploaded("hello");
        var image = new UploadPolicy("test-image", Set.of("audio/webm"), 10);
        assertFails(CommonError.FORBIDDEN, () -> storage.promote(AUDIO, UUID.randomUUID(), key));
        assertFails(CommonError.FORBIDDEN, () -> storage.promote(image, owner, key));
    }

    @Test
    void refusesToWorkWithoutAnOwner() {
        assertThatThrownBy(() -> storage.presignUpload(AUDIO, null, "audio/webm"))
                .isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> storage.promote(AUDIO, null, uploadKey(null)))
                .isInstanceOf(NullPointerException.class);
    }

    @Test
    void rejectsCraftedKeys() {
        var offline = storage("http://localhost:1", StorageStack.SECRET_KEY, Clock.systemUTC());
        var id = UUID.randomUUID();
        for (String key :
                new String[] {
                    null,
                    "",
                    mediaKey(),
                    "tmp/test-audio/" + owner + "/",
                    "tmp/test-audio/" + owner + "/../" + id,
                    "tmp/test-audio/" + owner + "/" + id + "/x",
                    "tmp/test-audio/" + owner + "/" + id + "\n"
                }) {
            assertFails(CommonError.FORBIDDEN, () -> offline.promote(AUDIO, owner, key));
        }
    }

    @Test
    void rejectsObjectOutsideThePolicy() throws IOException {
        var key = uploaded("0123456789");
        var smaller = new UploadPolicy("test-audio", Set.of("audio/webm"), 5);
        var otherType = new UploadPolicy("test-audio", Set.of("audio/mpeg"), 10);
        assertFails(CommonError.INVALID_REQUEST, () -> storage.promote(smaller, owner, key));
        assertFails(CommonError.INVALID_REQUEST, () -> storage.promote(otherType, owner, key));
    }

    @Test
    void reportsMissingUpload() {
        assertFails(CommonError.NOT_FOUND, () -> storage.promote(AUDIO, owner, uploadKey(owner)));
    }

    @Test
    void laterUploadCannotChangeThePromotedObject() throws IOException {
        var upload = storage.presignUpload(AUDIO, owner, "audio/webm");
        post(upload, "original".getBytes());
        var stored = storage.promote(AUDIO, owner, upload.key());
        assertThat(post(upload, "changed".getBytes()).status()).isEqualTo(204);
        assertThat(get(storage.presignRead(stored.key(), Duration.ofMinutes(1))).text())
                .isEqualTo("original");
    }

    @Test
    void promotingTwiceGivesTwoObjects() throws IOException {
        var key = uploaded("hello");
        assertThat(storage.promote(AUDIO, owner, key).key())
                .isNotEqualTo(storage.promote(AUDIO, owner, key).key());
    }

    @Test
    void readExpires() throws Exception {
        var stored = storage.promote(AUDIO, owner, uploaded("hello"));
        var url = storage.presignRead(stored.key(), Duration.ofSeconds(1));
        int status = 0;
        for (int i = 0; i < 20 && status != 403; i++) {
            Thread.sleep(250);
            status = get(url).status();
        }
        assertThat(status).isEqualTo(403);
    }

    @Test
    void readRejectsBadInput() {
        for (ThrowingCallable read :
                new ThrowingCallable[] {
                    () -> storage.presignRead(uploadKey(owner), Duration.ofMinutes(1)),
                    () -> storage.presignRead(null, Duration.ofMinutes(1)),
                    () -> storage.presignRead(mediaKey(), Duration.ZERO),
                    () -> storage.presignRead(mediaKey(), Duration.ofMinutes(61))
                }) {
            assertThatThrownBy(read).isInstanceOf(IllegalArgumentException.class);
        }
    }

    @Test
    void deleteIsRepeatable() throws IOException {
        var key = storage.promote(AUDIO, owner, uploaded("hello")).key();
        var url = storage.presignRead(key, Duration.ofMinutes(1));
        storage.delete(key);
        storage.delete(key);
        assertThat(get(url).status()).isEqualTo(404);
        assertThatThrownBy(() -> storage.delete(uploadKey(owner)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void reportsOutage() {
        var offline = storage("http://localhost:1", StorageStack.SECRET_KEY, Clock.systemUTC());
        assertFails(
                CommonError.STORAGE_UNAVAILABLE,
                () -> offline.promote(AUDIO, owner, uploadKey(owner)));
        assertFails(CommonError.STORAGE_UNAVAILABLE, () -> offline.delete(mediaKey()));
    }

    private String uploaded(String content) throws IOException {
        var upload = storage.presignUpload(AUDIO, owner, "audio/webm");
        assertThat(post(upload, content.getBytes()).status()).isEqualTo(204);
        return upload.key();
    }

    private static String uploadKey(UUID owner) {
        return "tmp/test-audio/" + owner + "/" + UUID.randomUUID();
    }

    private static String mediaKey() {
        return "media/test-audio/" + UUID.randomUUID();
    }

    private static ObjectStorage storage(String endpoint, String secretKey, Clock clock) {
        var properties =
                new StorageProperties(
                        endpoint,
                        StorageStack.publicUrl(),
                        StorageStack.BUCKET,
                        StorageStack.ACCESS_KEY,
                        secretKey);
        var configuration = new StorageConfiguration();
        return new ObjectStorage(
                configuration.storageClient(properties),
                configuration.storageSigner(properties),
                properties,
                clock);
    }

    private static void assertFails(CommonError error, ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOf(ApiException.class).hasMessage(error.message());
    }

    private static ObjectStorage.Upload with(
            ObjectStorage.Upload upload, String field, String value) {
        var fields = new HashMap<>(upload.fields());
        fields.put(field, value);
        return new ObjectStorage.Upload(upload.key(), upload.url(), fields, upload.expiresAt());
    }

    public record Reply(int status, String text) {}

    /** Sends the form as a browser does: signed fields first, then the file with its own type. */
    public static Reply post(ObjectStorage.Upload upload, byte[] content) throws IOException {
        var form = new MultipartBody.Builder().setType(MultipartBody.FORM);
        for (Map.Entry<String, String> field : upload.fields().entrySet())
            form.addFormDataPart(field.getKey(), field.getValue());
        form.addFormDataPart(
                "file",
                "recording",
                RequestBody.create(content, MediaType.get("audio/webm;codecs=opus")));
        return send(new Request.Builder().url(upload.url()).post(form.build()).build());
    }

    public static Reply get(String url) throws IOException {
        return send(new Request.Builder().url(url).build());
    }

    /** What a link gives. */
    public static String content(String url) {
        try {
            var reply = get(url);
            assertThat(reply.status()).as(reply.text()).isEqualTo(200);
            return reply.text();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** As ai-service does with a link to write. */
    public static void put(String url, String content) {
        var body = RequestBody.create(content, MediaType.get("audio/mpeg"));
        try {
            var reply = send(new Request.Builder().url(url).put(body).build());
            assertThat(reply.status()).as(reply.text()).isEqualTo(200);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static Reply send(Request request) throws IOException {
        try (var response = HTTP.newCall(request).execute()) {
            return new Reply(response.code(), response.body().string());
        }
    }
}
