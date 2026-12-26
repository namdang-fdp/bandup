package com.bandup.modules.intake.repository;

import com.bandup.modules.intake.entity.IntakePackage;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface IntakePackageRepository extends JpaRepository<IntakePackage, UUID> {
    Optional<IntakePackage> findBySenderIdAndSenderRef(UUID senderId, String senderRef);

    Optional<IntakePackage> findByIdAndSenderId(UUID id, UUID senderId);

    /**
     * @param senderRef null for all
     */
    @Query(
            """
            SELECT p FROM IntakePackage p
            WHERE p.senderId = :senderId AND (:senderRef IS NULL OR p.senderRef = :senderRef)
            ORDER BY p.id DESC
            """)
    Page<IntakePackage> findOf(UUID senderId, String senderRef, Pageable page);
}
