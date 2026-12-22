package com.bandup.infrastructure.storage;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("bandup.storage")
record StorageProperties(
        String endpoint, String publicUrl, String bucket, String accessKey, String secretKey) {
    boolean configured() {
        return !accessKey.isBlank() && !secretKey.isBlank();
    }
}
