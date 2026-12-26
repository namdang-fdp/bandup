package com.bandup.infrastructure.avatar;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("bandup.avatar")
record AvatarServiceProperties(String url, String serviceKey) {}
