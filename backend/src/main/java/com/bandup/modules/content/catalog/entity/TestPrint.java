package com.bandup.modules.content.catalog.entity;

import java.util.UUID;

/** Query result: one question print of a test. */
public record TestPrint(UUID testId, UUID hash) {}
