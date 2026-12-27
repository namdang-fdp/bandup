package com.bandup.modules.intake.api.dto;

import java.time.Instant;
import java.util.Map;

/** Where to POST one file, and the key to put in the item afterwards. */
public record IntakeUpload(String key, String url, Map<String, String> fields, Instant expiresAt) {}
