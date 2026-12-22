package com.bandup.infrastructure.storage;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.database.PostgresTestBase;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.time.Duration;
import java.util.Set;
import java.util.UUID;

/** Runs the adapter with the beans and STORAGE_* settings of the real application. */
@SpringBootTest
class StorageWiringTest {
    @Autowired ObjectStorage storage;

    @DynamicPropertySource
    static void configure(DynamicPropertyRegistry registry) {
        PostgresTestBase.register(registry);
        registry.add("STORAGE_ENDPOINT", StorageStack::endpoint);
        registry.add("STORAGE_PUBLIC_URL", StorageStack::publicUrl);
        registry.add("STORAGE_BUCKET", () -> StorageStack.BUCKET);
        registry.add("STORAGE_ACCESS_KEY", () -> StorageStack.ACCESS_KEY);
        registry.add("STORAGE_SECRET_KEY", () -> StorageStack.SECRET_KEY);
    }

    @Test
    void uploadsPromotesAndReads() throws Exception {
        var policy = new UploadPolicy("test-audio", Set.of("audio/webm"), 10);
        var owner = UUID.randomUUID();
        var upload = storage.presignUpload(policy, owner, "audio/webm");
        assertThat(ObjectStorageTest.post(upload, "hello".getBytes()).status()).isEqualTo(204);
        var stored = storage.promote(policy, owner, upload.key());
        var url = storage.presignRead(stored.key(), Duration.ofMinutes(1));
        // The direct MinIO port would also serve the file and hide swapped clients.
        assertThat(url).startsWith(StorageStack.publicUrl());
        assertThat(ObjectStorageTest.get(url).text()).isEqualTo("hello");
    }
}
