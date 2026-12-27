package com.bandup.modules.content.catalog.entity;

import java.util.UUID;

/** How many questions of some test a published one has as well. */
public record SharedQuestions(UUID testId, String title, long count) {}
