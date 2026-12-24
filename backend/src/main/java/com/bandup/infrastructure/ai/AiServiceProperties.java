package com.bandup.infrastructure.ai;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("bandup.ai")
record AiServiceProperties(String url, String serviceKey) {}
