package com.bandup.modules.community.entity;

import java.util.UUID;

/** How many of something belong to an article or a comment. */
public record Tally(UUID id, long count) {}
