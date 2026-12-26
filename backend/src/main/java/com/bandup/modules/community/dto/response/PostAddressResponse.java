package com.bandup.modules.community.dto.response;

import java.time.Instant;

/** For the sitemap. */
public record PostAddressResponse(String slug, Instant updatedAt) {}
