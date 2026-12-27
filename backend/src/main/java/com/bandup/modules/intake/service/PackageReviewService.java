package com.bandup.modules.intake.service;

import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.intake.dto.request.ListReviewPackagesRequest;
import com.bandup.modules.intake.dto.request.PackageItemsRequest;
import com.bandup.modules.intake.dto.response.PackageActionResponse;
import com.bandup.modules.intake.dto.response.ReviewPackageResponse;
import com.bandup.modules.intake.dto.response.ReviewPackageSummaryResponse;
import com.bandup.modules.intake.dto.response.SolveCostResponse;
import com.bandup.modules.intake.enumType.ActionStatus;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.UUID;

/**
 * For reviewers. They reach only packages that ask for a review and whose type they may review; any
 * other id answers NOT_FOUND. Actions run in the background, one at a time for each package:
 * PACKAGE_BUSY meanwhile.
 */
public interface PackageReviewService {
    /** Newest first. */
    Page<ReviewPackageSummaryResponse> list(Principal actor, ListReviewPackagesRequest request);

    ReviewPackageResponse get(Principal actor, UUID packageId);

    /** Remembers that the reviewer opened an item. ITEM_CHANGED when this revision is gone. */
    void view(Principal actor, UUID packageId, UUID itemId, UUID revision);

    /** SAMPLES_UNREAD until the reviewer opened every sample, OWN_PACKAGE for their own one. */
    PackageActionResponse publish(
            Principal actor, UUID packageId, List<PackageItemsRequest.Item> items);

    PackageActionResponse giveBack(
            Principal actor, UUID packageId, List<PackageItemsRequest.Item> items, String note);

    /** Takes down whatever learners see of this package. */
    PackageActionResponse retract(Principal actor, UUID packageId, String note);

    /** What AI would cost for these items. Those it solved already are free. */
    SolveCostResponse solveCost(
            Principal actor, UUID packageId, List<PackageItemsRequest.Item> items);

    /**
     * Has AI solve items again without the key. A doubt moves the item to NEEDS_REVIEW, and nothing
     * else changes. Throws what {@code IntakeSolver.requireReady} throws.
     */
    PackageActionResponse solve(
            Principal actor, UUID packageId, List<PackageItemsRequest.Item> items);

    /** Ends a running action and tells the sender, once. */
    void end(UUID actionId, ActionStatus status);
}
