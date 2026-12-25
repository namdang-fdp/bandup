package com.bandup.modules.identity.api;

import java.util.UUID;

/**
 * Asked before a learner's page is shown. The module that knows about blocks implements it, so this
 * one needs to know nothing about that module.
 */
public interface PageGuard {
    boolean blocks(UUID ownerId, UUID readerId);
}
