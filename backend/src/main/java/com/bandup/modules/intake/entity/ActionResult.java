package com.bandup.modules.intake.entity;

import java.util.UUID;

/**
 * @param done the item is now what the reviewer wanted
 * @param reason why it was left behind, or that somebody else was faster; stable
 * @param text what the reason needs to be understood
 */
public record ActionResult(UUID itemId, boolean done, String reason, String text) {}
