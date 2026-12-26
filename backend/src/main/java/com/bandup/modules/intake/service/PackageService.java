package com.bandup.modules.intake.service;

import com.bandup.common.security.TokenAuthenticator.Token;
import com.bandup.modules.intake.dto.request.CreateIntakeUploadRequest;
import com.bandup.modules.intake.dto.request.ListPackagesRequest;
import com.bandup.modules.intake.dto.request.SendPackageRequest;
import com.bandup.modules.intake.dto.response.IntakeUploadResponse;
import com.bandup.modules.intake.dto.response.PackageCheckResponse;
import com.bandup.modules.intake.dto.response.PackageResponse;
import com.bandup.modules.intake.dto.response.PackageSummaryResponse;

import org.springframework.data.domain.Page;

import java.util.UUID;

/** For senders. They reach only their own packages; any other id answers NOT_FOUND. */
public interface PackageService {
    /** Stores nothing. */
    PackageCheckResponse check(UUID senderId, Token token, SendPackageRequest request);

    /**
     * Stores the package and works on it in the background. The same senderRef with the same
     * content gives the package that is already there; with other content SENDER_REF_USED.
     */
    PackageResponse send(UUID senderId, Token token, SendPackageRequest request);

    /** Where to put one file before the package that needs it. */
    IntakeUploadResponse upload(UUID senderId, Token token, CreateIntakeUploadRequest request);

    /** Newest first. */
    Page<PackageSummaryResponse> list(UUID senderId, ListPackagesRequest request);

    PackageResponse get(UUID senderId, UUID packageId);
}
