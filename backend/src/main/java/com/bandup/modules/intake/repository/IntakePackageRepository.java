package com.bandup.modules.intake.repository;

import com.bandup.modules.intake.entity.IntakePackage;
import com.bandup.modules.intake.entity.ItemPlace;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface IntakePackageRepository extends JpaRepository<IntakePackage, UUID> {
    Optional<IntakePackage> findBySenderIdAndSenderRef(UUID senderId, String senderRef);

    Optional<IntakePackage> findByIdAndSenderId(UUID id, UUID senderId);

    /** For reviewers: what stays with its sender is not here. */
    Page<IntakePackage> findBySubmitTrueAndTypeInOrderByIdDesc(
            Collection<String> types, Pageable page);

    @Query(
            """
            SELECT i.id, p.id, p.title FROM IntakeItem i JOIN IntakePackage p ON p.id = i.packageId
            WHERE i.id IN :itemIds AND p.submit
            """)
    List<ItemPlace> findSubmittedOf(Collection<UUID> itemIds);

    /**
     * @param senderRef null for all
     * @param type null for all
     */
    @Query(
            """
            SELECT p FROM IntakePackage p
            WHERE p.senderId = :senderId AND (:senderRef IS NULL OR p.senderRef = :senderRef)
                AND (:type IS NULL OR p.type = :type)
            ORDER BY p.id DESC
            """)
    Page<IntakePackage> findOf(UUID senderId, String senderRef, String type, Pageable page);
}
