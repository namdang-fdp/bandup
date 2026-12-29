package com.bandup.modules.intake.policy;

import com.bandup.modules.intake.api.dto.IntakeContent;
import com.bandup.modules.intake.entity.ItemSummary;
import com.bandup.modules.intake.enumType.ItemGroup;

import lombok.AccessLevel;
import lombok.NoArgsConstructor;

@NoArgsConstructor(access = AccessLevel.PRIVATE)
public final class ItemPolicy {
    private static final String DRAFT = "DRAFT";
    private static final String IN_REVIEW = "IN_REVIEW";
    private static final String PUBLISHED = "PUBLISHED";

    /**
     * @param content null when it was deleted, or never made
     */
    public static ItemGroup group(ItemSummary item, IntakeContent content) {
        return switch (item.state()) {
            case PENDING -> ItemGroup.PENDING;
            case REJECTED -> ItemGroup.REJECTED;
            case CREATED ->
                    item.findings().isEmpty() && !edited(item, content)
                            ? ItemGroup.PASSED
                            : ItemGroup.NEEDS_REVIEW;
        };
    }

    /** Since the machine looked at it, or at a new version of it. */
    public static boolean edited(ItemSummary item, IntakeContent content) {
        return content != null
                && item.checkedVersion() != null
                && item.checkedVersion() < content.version();
    }

    public static boolean solved(ItemSummary item, IntakeContent content) {
        return content != null
                && item.solvedVersion() != null
                && item.solvedVersion() == content.version();
    }

    public static boolean waiting(IntakeContent content) {
        return content != null && IN_REVIEW.equals(content.state());
    }

    /** The version of what its sender works on. */
    public static int latestVersion(IntakeContent content) {
        return content.newVersion() == null ? content.version() : content.newVersion().version();
    }

    /** Only its sender sees it, or reviewers too. */
    public static boolean unpublished(IntakeContent content) {
        return DRAFT.equals(content.state()) || IN_REVIEW.equals(content.state());
    }

    public static boolean published(IntakeContent content) {
        return content != null && PUBLISHED.equals(content.state());
    }
}
