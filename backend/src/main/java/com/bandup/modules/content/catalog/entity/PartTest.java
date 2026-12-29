package com.bandup.modules.content.catalog.entity;

import java.time.Instant;
import java.util.UUID;

/** Query result: a published test without its parts. */
public record PartTest(UUID id, String title, Instant publishedAt, int printsVersion) {}
