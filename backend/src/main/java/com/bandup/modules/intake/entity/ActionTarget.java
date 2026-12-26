package com.bandup.modules.intake.entity;

import java.util.UUID;

/**
 * @param revision what the reviewer saw; null when a package is taken down
 */
public record ActionTarget(UUID id, UUID revision) {}
