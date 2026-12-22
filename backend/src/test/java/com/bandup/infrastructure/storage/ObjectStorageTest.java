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

class ObjectStorageTest {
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

    private record Reply(int status, String text) {}

    /** Sends the form as a browser does: signed fields first, then the file with its own type. */
    private static Reply post(ObjectStorage.Upload upload, byte[] content) throws IOException {
        var form = new MultipartBody.Builder().setType(MultipartBody.FORM);
        for (Map.Entry<String, String> field : upload.fields().entrySet())
            form.addFormDataPart(field.getKey(), field.getValue());
        form.addFormDataPart(
                "file",
                "recording",
                RequestBody.create(content, MediaType.get("audio/webm;codecs=opus")));
        var request = new Request.Builder().url(upload.url()).post(form.build()).build();
        try (var response = HTTP.newCall(request).execute()) {
            return new Reply(response.code(), response.body().string());
        }
    }
}
