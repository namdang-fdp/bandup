package com.bandup.modules.identity.event;

import java.util.UUID;

/**
 * An administrator locked this account or ended its sessions. Their next request is refused either
 * way; a module that keeps something open for them, like a socket, closes it now.
 */
public record AccountLockedEvent(UUID id, UUID userId) {}
