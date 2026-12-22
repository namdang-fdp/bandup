package com.bandup.infrastructure.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;

import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.errors.ErrorResponseException;
import okhttp3.Request;

class StorageProvisionTest {
    @Test
    void provisioningTwiceKeepsOneCleanupRule() {
        StorageStack.provision();
        var json = StorageStack.run("mc", "ilm", "rule", "export", "store/" + StorageStack.BUCKET);
        var rules = JsonMapper.shared().readTree(json).path("Rules");
        assertThat(rules).hasSize(1);
        var rule = rules.get(0);
        assertThat(rule.path("Status").asString()).isEqualTo("Enabled");
        assertThat(rule.path("Filter").path("Prefix").asString()).isEqualTo("tmp/");
        assertThat(rule.path("Expiration").path("Days").asInt()).isEqualTo(1);
    }

    @Test
    void appUserCannotCreateAnotherBucket() {
        var app =
                MinioClient.builder()
                        .endpoint(StorageStack.endpoint())
                        .region("us-east-1")
                        .credentials(StorageStack.ACCESS_KEY, StorageStack.SECRET_KEY)
                        .build();
        assertThatThrownBy(() -> app.makeBucket(MakeBucketArgs.builder().bucket("other").build()))
                .isInstanceOfSatisfying(
                        ErrorResponseException.class,
                        e -> assertThat(e.errorResponse().code()).isEqualTo("AccessDenied"));
    }

    @Test
    void proxyExposesOnlyTheBucket() throws Exception {
        assertThat(status("/")).isEqualTo(404);
        assertThat(status("/minio/admin/v3/info")).isEqualTo(404);
        assertThat(status("/bandup-media")).isEqualTo(403);
        assertThat(status("/bandup-media/media/x")).isEqualTo(403);
    }

    private static int status(String path) throws IOException {
        var request = new Request.Builder().url(StorageStack.publicUrl() + path).build();
        try (var response = StorageStack.http().newCall(request).execute()) {
            return response.code();
        }
    }
}
