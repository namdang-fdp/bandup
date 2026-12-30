package com.bandup.modules.content.catalog.entity;

import com.bandup.modules.content.catalog.enumType.TestStatus;

import java.time.Instant;
import java.util.UUID;

/** Query result: one version of a test and the one it came from. */
public record TestVersion(
        UUID id, UUID derivedFromTestId, String title, TestStatus status, Instant publishedAt) {}
