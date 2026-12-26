package com.bandup.modules.content.catalog.entity;

import java.util.UUID;

/** The stored cover of a test, a part or a clip. */
public record CoverKey(UUID ownerId, String objectKey) {}
