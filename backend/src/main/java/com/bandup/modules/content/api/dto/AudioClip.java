package com.bandup.modules.content.api.dto;

import java.util.List;
import java.util.UUID;

/**
 * A listening part, or one group of it when each group has its own audio. The id is the id of that
 * part or group. URLs are signed and work for one hour.
 */
public record AudioClip(
        UUID id, String partCode, String title, String transcript, List<String> audioUrls) {}
