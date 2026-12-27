package com.bandup.modules.control.repository;

import com.bandup.modules.control.entity.SiteAnnouncement;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface SiteAnnouncementRepository extends JpaRepository<SiteAnnouncement, UUID> {
    Optional<SiteAnnouncement> findFirstByOrderByCreatedAtDesc();
}
