package com.bandup.infrastructure.storage;

import java.util.Set;

/** What one kind of upload may contain. Each module declares its own; types are lowercase. */
public record UploadPolicy(String purpose, Set<String> contentTypes, long maxBytes) {
    public UploadPolicy {
        if (!purpose.matches("[a-z][a-z-]*") || contentTypes.isEmpty() || maxBytes < 1)
            throw new IllegalArgumentException("Unusable upload policy");
        contentTypes = Set.copyOf(contentTypes);
    }
}
