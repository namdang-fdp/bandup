package com.bandup.infrastructure.storage;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.Duration;

import io.minio.MinioClient;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(StorageProperties.class)
class StorageConfiguration {
    @Bean
    MinioClient storageClient(StorageProperties properties) {
        var client = client(properties.endpoint(), properties);
        client.setTimeout(
                Duration.ofSeconds(2).toMillis(),
                Duration.ofSeconds(30).toMillis(),
                Duration.ofSeconds(30).toMillis());
        return client;
    }

    /** Only signs. The public host is often unreachable from the backend itself. */
    @Bean
    MinioClient storageSigner(StorageProperties properties) {
        return client(properties.publicUrl(), properties);
    }

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }

    private static MinioClient client(String endpoint, StorageProperties properties) {
        // Without a region the SDK asks the server for it before signing.
        var builder = MinioClient.builder().endpoint(endpoint).region("us-east-1");
        // The SDK rejects blank keys; ObjectStorage refuses to work without them.
        if (properties.configured())
            builder.credentials(properties.accessKey(), properties.secretKey());
        return builder.build();
    }
}
