package com.bandup.modules.intake.api;

import com.bandup.modules.intake.api.dto.IntakePackageRef;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;

public interface IntakeApi {
    /**
     * The package each item came in, for reviewers. Items of packages that were never meant for
     * everybody are left out.
     */
    Map<UUID, IntakePackageRef> packagesOf(Collection<UUID> itemIds);
}
