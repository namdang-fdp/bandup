package com.bandup.infrastructure.auth;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("bandup.auth")
record BetterAuthProperties(String upstreamUrl, String serviceKey, String appUrl) {}
