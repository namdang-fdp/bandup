package com.bandup.modules.content.catalog.repository;

import com.bandup.modules.content.catalog.entity.MediaAsset;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface MediaAssetRepository extends JpaRepository<MediaAsset, UUID> {
    boolean existsByObjectKey(String objectKey);
}
