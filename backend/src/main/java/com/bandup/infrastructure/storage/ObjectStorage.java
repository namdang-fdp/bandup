package com.bandup.infrastructure.storage;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;

import lombok.AccessLevel;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import io.minio.CopyObjectArgs;
import io.minio.GetObjectArgs;
import io.minio.GetPresignedObjectUrlArgs;
import io.minio.Http;
import io.minio.ListObjectsArgs;
import io.minio.MinioClient;
import io.minio.PostPolicy;
import io.minio.PutObjectArgs;
import io.minio.RemoveObjectArgs;
import io.minio.SourceObject;
import io.minio.StatObjectArgs;
import io.minio.errors.ErrorResponseException;
import io.minio.errors.MinioException;

/**
 * Private objects in one MinIO bucket (ADR-006). Browsers upload to a temporary key that names its
 * owner; modules store only the key of the promoted copy.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ObjectStorage {
    /** The client posts every field unchanged, then the file as the last part. */
    public record Upload(String key, String url, Map<String, String> fields, Instant expiresAt) {}

    public record StoredObject(String key, String contentType, long size) {}

    private static final Duration UPLOAD_TTL = Duration.ofMinutes(10);
    private static final Duration MAX_TTL = Duration.ofHours(1);
    private static final String MEDIA = "media/";
    private static final String ERASURES = "erasures/";
    private static final String ID = "[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}";

    MinioClient storageClient;
    MinioClient storageSigner;
    StorageProperties properties;
    Clock clock;

    public boolean configured() {
        return properties.configured();
    }

    /** Whether the server answers at all; the object does not have to exist. */
    public boolean ready() {
        try {
            storageClient.statObject(
                    StatObjectArgs.builder()
                            .bucket(properties.bucket())
                            .object(MEDIA + "health")
                            .build());
            return true;
        } catch (ErrorResponseException e) {
            return true;
        } catch (MinioException | RuntimeException e) {
            return false;
        }
    }

    public Upload presignUpload(UploadPolicy policy, UUID ownerId, String contentType) {
        String type = mediaType(contentType);
        if (!policy.contentTypes().contains(type))
            throw new ApiException(CommonError.INVALID_REQUEST, null);
        String key = uploadPrefix(policy, ownerId) + UUID.randomUUID();
        Instant expiresAt = clock.instant().plus(UPLOAD_TTL);
        return call(() -> {
            var form = new PostPolicy(properties.bucket(), expiresAt.atZone(ZoneOffset.UTC));
            form.addEqualsCondition("key", key);
            form.addEqualsCondition("Content-Type", type);
            form.addContentLengthRangeCondition(1L, policy.maxBytes());
            var fields = new HashMap<>(storageSigner.getPresignedPostFormData(form));
            fields.put("key", key);
            fields.put("Content-Type", type);
            return new Upload(
                    key, properties.publicUrl() + "/" + properties.bucket(), fields, expiresAt);
        });
    }

    /**
     * Copies a checked upload to a new permanent key. The signed form can still overwrite the
     * temporary object, never the copy. Call it outside a database transaction, and delete the copy
     * if storing its key fails.
     */
    public StoredObject promote(UploadPolicy policy, UUID ownerId, String uploadKey) {
        requireUploadKey(policy, ownerId, uploadKey);
        String bucket = properties.bucket();
        return call(() -> {
            var upload =
                    storageClient.statObject(
                            StatObjectArgs.builder().bucket(bucket).object(uploadKey).build());
            if (upload.size() < 1
                    || upload.size() > policy.maxBytes()
                    || !policy.contentTypes().contains(upload.contentType()))
                throw new ApiException(CommonError.INVALID_REQUEST, null);
            String key = newKey(policy.purpose());
            // The ETag condition refuses an object replaced after the check above.
            var source =
                    SourceObject.builder()
                            .bucket(bucket)
                            .object(uploadKey)
                            .matchETag(upload.etag())
                            .build();
            storageClient.copyObject(
                    CopyObjectArgs.builder().bucket(bucket).object(key).source(source).build());
            return new StoredObject(key, upload.contentType(), upload.size());
        });
    }

    /**
     * The bytes of a checked upload, for a module that stores something else than what was sent.
     * Only for small files: all of it is in memory.
     */
    public byte[] readUpload(UploadPolicy policy, UUID ownerId, String uploadKey) {
        requireUploadKey(policy, ownerId, uploadKey);
        String bucket = properties.bucket();
        return call(() -> {
            var request = GetObjectArgs.builder().bucket(bucket).object(uploadKey).build();
            try (var file = storageClient.getObject(request)) {
                // One byte more than allowed tells that the object is too large.
                byte[] bytes = file.readNBytes((int) policy.maxBytes() + 1);
                if (bytes.length < 1 || bytes.length > policy.maxBytes())
                    throw new ApiException(CommonError.INVALID_REQUEST, null);
                return bytes;
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
        });
    }

    /** The bytes of a stored object. Only for small files: all of it is in memory. */
    public byte[] read(String key, long maxBytes) {
        requireMediaKey(key);
        return call(() -> {
            var request = GetObjectArgs.builder().bucket(properties.bucket()).object(key).build();
            try (var file = storageClient.getObject(request)) {
                return file.readNBytes((int) maxBytes);
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
        });
    }

    /** Stores bytes the module made itself. Delete the object if storing its key fails. */
    public StoredObject store(UploadPolicy policy, String contentType, byte[] bytes) {
        String key = MEDIA + policy.purpose() + "/" + UUID.randomUUID();
        return call(() -> {
            storageClient.putObject(
                    PutObjectArgs.builder()
                            .bucket(properties.bucket())
                            .object(key)
                            .contentType(contentType)
                            .stream(new ByteArrayInputStream(bytes), (long) bytes.length, -1L)
                            .build());
            return new StoredObject(key, contentType, bytes.length);
        });
    }

    /** Does not check access: the calling module must, every time. */
    public String presignRead(String key, Duration ttl) {
        return presignRead(storageSigner, key, ttl);
    }

    /** For our own services, which cannot reach the public host. Never give it to a browser. */
    public String presignInternalRead(String key, Duration ttl) {
        return presignRead(storageClient, key, ttl);
    }

    /** A place for an object that one of our own services makes. */
    public static String newKey(String purpose) {
        return keyOf(purpose, UUID.randomUUID());
    }

    /** The same place for the same id, for work that may run twice. */
    public static String keyOf(String purpose, UUID id) {
        return MEDIA + purpose + "/" + id;
    }

    /**
     * For our own services, which cannot reach the public host. Never give it to a browser: it
     * limits neither size nor type.
     */
    public String presignInternalWrite(String key, Duration ttl) {
        return presign(storageClient, Http.Method.PUT, key, ttl);
    }

    private String presignRead(MinioClient signer, String key, Duration ttl) {
        return presign(signer, Http.Method.GET, key, ttl);
    }

    private String presign(MinioClient signer, Http.Method method, String key, Duration ttl) {
        requireMediaKey(key);
        if (ttl.toSeconds() < 1 || ttl.compareTo(MAX_TTL) > 0)
            throw new IllegalArgumentException("Expected a lifetime from one second to one hour");
        return call(() ->
                signer.getPresignedObjectUrl(
                        GetPresignedObjectUrlArgs.builder()
                                .method(method)
                                .bucket(properties.bucket())
                                .object(key)
                                .expiry((int) ttl.toSeconds())
                                .build()));
    }

    /** Succeeds when the object is already gone. */
    public void delete(String key) {
        requireMediaKey(key);
        call(() -> {
            storageClient.removeObject(
                    RemoveObjectArgs.builder().bucket(properties.bucket()).object(key).build());
            return null;
        });
    }

    /**
     * Remembers outside the database that this account is being deleted: a restored backup does not
     * know. Only the id and the day; the bucket drops it after 100 days, longer than any backup.
     */
    public void noteErasure(UUID userId) {
        byte[] day = LocalDate.now(clock).toString().getBytes(StandardCharsets.UTF_8);
        call(() ->
                storageClient.putObject(
                        PutObjectArgs.builder()
                                .bucket(properties.bucket())
                                .object(ERASURES + userId)
                                .contentType("text/plain")
                                .stream(new ByteArrayInputStream(day), (long) day.length, -1L)
                                .build()));
    }

    /** Whose accounts were deleted in the last 100 days. */
    public List<UUID> erasures() {
        return call(() -> {
            var ids = new ArrayList<UUID>();
            var notes =
                    storageClient.listObjects(
                            ListObjectsArgs.builder()
                                    .bucket(properties.bucket())
                                    .prefix(ERASURES)
                                    .build());
            for (var note : notes)
                ids.add(UUID.fromString(note.get().objectName().substring(ERASURES.length())));
            return ids;
        });
    }

    private static void requireMediaKey(String key) {
        if (key == null || !key.startsWith(MEDIA))
            throw new IllegalArgumentException("Expected the key of a promoted object");
    }

    private static void requireUploadKey(UploadPolicy policy, UUID ownerId, String uploadKey) {
        String prefix = uploadPrefix(policy, ownerId);
        if (uploadKey == null
                || !uploadKey.startsWith(prefix)
                || !uploadKey.substring(prefix.length()).matches(ID))
            throw new ApiException(CommonError.FORBIDDEN, null);
    }

    private static String uploadPrefix(UploadPolicy policy, @NonNull UUID ownerId) {
        return "tmp/" + policy.purpose() + "/" + ownerId + "/";
    }

    /** Recorders report types such as audio/webm;codecs=opus. */
    private static String mediaType(String contentType) {
        return contentType == null
                ? ""
                : contentType.split(";", 2)[0].strip().toLowerCase(Locale.ROOT);
    }

    private interface StorageCall<T> {
        T run() throws MinioException;
    }

    private <T> T call(StorageCall<T> call) {
        // An anonymous client would return unsigned URLs instead of failing.
        if (!properties.configured()) throw new ApiException(CommonError.STORAGE_UNAVAILABLE, null);
        try {
            return call.run();
        } catch (ErrorResponseException e) {
            String code = e.errorResponse().code();
            if (code.equals("NoSuchKey")) throw new ApiException(CommonError.NOT_FOUND, null);
            if (code.equals("PreconditionFailed"))
                throw new ApiException(CommonError.INVALID_REQUEST, null);
            log.error("Storage refused a call: {}", code);
            throw new ApiException(CommonError.STORAGE_UNAVAILABLE, null);
        } catch (MinioException | IllegalStateException e) {
            log.error("Storage call failed: {}", e.getClass().getSimpleName());
            throw new ApiException(CommonError.STORAGE_UNAVAILABLE, null);
        }
    }
}
