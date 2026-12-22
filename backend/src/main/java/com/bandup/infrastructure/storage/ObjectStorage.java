package com.bandup.infrastructure.storage;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;

import lombok.AccessLevel;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import io.minio.MinioClient;
import io.minio.PostPolicy;
import io.minio.errors.MinioException;

/**
 * Private objects in one MinIO bucket (ADR-006). Browsers upload to a temporary key that names its
 * owner; modules store only the key of the promoted copy.
 */
@Slf4j
@Component
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ObjectStorage {
    /** The client posts every field unchanged, then the file as the last part. */
    public record Upload(String key, String url, Map<String, String> fields, Instant expiresAt) {}

    private static final Duration UPLOAD_TTL = Duration.ofMinutes(10);

    MinioClient storageClient;
    MinioClient storageSigner;
    StorageProperties properties;
    Clock clock;

    @Autowired
    ObjectStorage(
            MinioClient storageClient, MinioClient storageSigner, StorageProperties properties) {
        this(storageClient, storageSigner, properties, Clock.systemUTC());
    }

    ObjectStorage(
            MinioClient storageClient,
            MinioClient storageSigner,
            StorageProperties properties,
            Clock clock) {
        this.storageClient = storageClient;
        this.storageSigner = storageSigner;
        this.properties = properties;
        this.clock = clock;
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

    private static String uploadPrefix(UploadPolicy policy, UUID ownerId) {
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
        } catch (MinioException | IllegalStateException e) {
            log.error("Storage call failed: {}", e.getClass().getSimpleName());
            throw new ApiException(CommonError.STORAGE_UNAVAILABLE, null);
        }
    }
}
