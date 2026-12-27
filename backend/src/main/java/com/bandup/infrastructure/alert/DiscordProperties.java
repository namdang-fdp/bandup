package com.bandup.infrastructure.alert;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("bandup.alert")
record DiscordProperties(String webhookUrl, String appUrl) {}
