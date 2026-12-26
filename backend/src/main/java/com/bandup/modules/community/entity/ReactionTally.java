package com.bandup.modules.community.entity;

import com.bandup.modules.community.enumType.ReactionType;

import java.util.UUID;

public record ReactionTally(UUID postId, ReactionType type, long count) {}
