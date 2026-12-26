package com.bandup.modules.room.entity;

import java.util.UUID;

public record UnreadMessages(UUID roomId, long unread) {}
