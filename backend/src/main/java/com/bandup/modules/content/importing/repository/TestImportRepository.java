package com.bandup.modules.content.importing.repository;

import com.bandup.modules.content.importing.entity.TestImport;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface TestImportRepository extends JpaRepository<TestImport, UUID> {
    Optional<TestImport> findByRequestedByAndContentHash(UUID requestedBy, String contentHash);
}
