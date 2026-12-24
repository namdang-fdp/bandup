package com.bandup.infrastructure.payment;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("bandup.payos")
record PayOsProperties(
        String clientId, String apiKey, String checksumKey, String baseUrl, String appUrl) {
    boolean complete() {
        return !clientId.isBlank() && !apiKey.isBlank() && !checksumKey.isBlank();
    }
}
