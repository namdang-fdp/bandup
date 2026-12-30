package com.bandup.modules.billing.event;

import java.util.UUID;

/** Somebody linked a Google account and may use the free AI from now on. It can arrive twice. */
public record FreeAiClaimedEvent(UUID userId) {}
