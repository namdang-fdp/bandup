package com.bandup.modules.intake.entity;

import java.util.UUID;

/** The package an item came in. */
public record ItemPlace(UUID itemId, UUID packageId, String title) {}
