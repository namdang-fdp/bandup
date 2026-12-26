package com.bandup.modules.community.entity;

import java.util.UUID;

/** A tag and how many public articles have it. */
public record TagUse(UUID id, String name, String slug, long posts) {}
