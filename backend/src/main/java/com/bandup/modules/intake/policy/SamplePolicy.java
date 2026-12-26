package com.bandup.modules.intake.policy;

import lombok.AccessLevel;
import lombok.NoArgsConstructor;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Collection;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

/** Which items a reviewer reads before publishing a whole package: a tenth, from 3 to 10. */
@NoArgsConstructor(access = AccessLevel.PRIVATE)
public final class SamplePolicy {
    private static final int LEAST = 3;
    private static final int MOST = 10;

    /**
     * Nobody can choose them, and nothing is stored: the order comes from a hash. Another reviewer
     * gets others, and an item that leaves the list changes nothing for the rest.
     */
    public static List<UUID> pick(UUID packageId, UUID reviewerId, Collection<UUID> itemIds) {
        int count = Math.clamp((itemIds.size() + 9) / 10, LEAST, MOST);
        return itemIds.stream()
                .sorted(Comparator.comparing(id -> hash(packageId + " " + reviewerId + " " + id)))
                .limit(count)
                .toList();
    }

    private static String hash(String text) {
        try {
            var bytes =
                    MessageDigest.getInstance("SHA-256")
                            .digest(text.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(bytes);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
