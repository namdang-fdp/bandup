package com.bandup.infrastructure.video;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param turnKeyId with its token it opens a way for networks that block UDP
 * @param accountId with its token it reads what Cloudflare counted
 */
@ConfigurationProperties("bandup.video.cloudflare")
record CloudflareProperties(
        String baseUrl,
        String graphqlUrl,
        String appId,
        String appToken,
        String turnKeyId,
        String turnToken,
        String accountId,
        String analyticsToken) {
    boolean calls() {
        return !appId.isBlank() && !appToken.isBlank();
    }

    boolean turn() {
        return !turnKeyId.isBlank() && !turnToken.isBlank();
    }

    boolean analytics() {
        return calls() && !accountId.isBlank() && !analyticsToken.isBlank();
    }
}
