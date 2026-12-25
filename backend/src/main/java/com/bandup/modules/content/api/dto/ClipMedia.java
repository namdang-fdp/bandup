package com.bandup.modules.content.api.dto;

import java.util.List;

/**
 * Signed links that work for one hour. Several files play one after the other; {@code posterUrl}
 * may be null.
 */
public record ClipMedia(List<String> urls, String posterUrl) {}
