package com.bandup.infrastructure.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import io.minio.ListObjectsArgs;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.errors.ErrorResponseException;
import okhttp3.Request;

class StorageProvisionTest {
    @Test
    void provisioningTwiceKeepsOneRuleForEachPlace() {
        StorageStack.provision();
        var json = StorageStack.run("mc", "ilm", "rule", "export", "store/" + StorageStack.BUCKET);
        var days = new HashMap<String, Integer>();
        for (var rule : JsonMapper.shared().readTree(json).path("Rules")) {
            assertThat(rule.path("Status").asString()).isEqualTo("Enabled");
            days.put(
                    rule.path("Filter").path("Prefix").asString(),
                    rule.path("Expiration").path("Days").asInt());
        }
        assertThat(days).isEqualTo(Map.of("tmp/", 1, "erasures/", 100));
    }

    @Test
    void appUserListsNothingButDeletedAccounts() {
        for (String prefix : List.of("", "media/", "tmp/"))
            assertThatThrownBy(() -> app().listObjects(list(prefix)).iterator().next().get())
                    .as(prefix)
                    .isInstanceOfSatisfying(
                            ErrorResponseException.class,
                            e -> assertThat(e.errorResponse().code()).isEqualTo("AccessDenied"));
    }

    private static ListObjectsArgs list(String prefix) {
        return ListObjectsArgs.builder().bucket(StorageStack.BUCKET).prefix(prefix).build();
    }

    private static MinioClient app() {
        return MinioClient.builder()
                .endpoint(StorageStack.endpoint())
                .region("us-east-1")
                .credentials(StorageStack.ACCESS_KEY, StorageStack.SECRET_KEY)
                .build();
    }

    @Test
    void appUserCannotCreateAnotherBucket() {
        assertThatThrownBy(() -> app().makeBucket(MakeBucketArgs.builder().bucket("other").build()))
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
