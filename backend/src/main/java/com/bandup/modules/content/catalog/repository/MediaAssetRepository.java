package com.bandup.modules.content.catalog.repository;

import com.bandup.modules.content.catalog.entity.CoverKey;
import com.bandup.modules.content.catalog.entity.MediaAsset;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

public interface MediaAssetRepository extends JpaRepository<MediaAsset, UUID> {
    boolean existsByObjectKey(String objectKey);

    @Query(
            """
            SELECT m.section.test.id, m.objectKey FROM MediaAsset m
            WHERE m.kind = COVER AND m.section.test.id IN :testIds
            ORDER BY m.section.orderIndex
            """)
    List<CoverKey> findCovers(Collection<UUID> testIds);

    @Query(
            """
            SELECT m.section.id, m.objectKey FROM MediaAsset m
            WHERE m.kind = COVER AND m.section.id IN :sectionIds
              AND m.section.test.status = PUBLISHED
            """)
    List<CoverKey> findSectionCovers(Collection<UUID> sectionIds);

    @Query(
            """
            SELECT g.id, m.objectKey FROM QuestionGroup g
            JOIN MediaAsset m ON m.section = g.section
            WHERE m.kind = COVER AND g.id IN :groupIds
              AND g.section.test.status = PUBLISHED
            """)
    List<CoverKey> findGroupCovers(Collection<UUID> groupIds);

    /** By test id: the cover of the first part that has one. Tests without any are left out. */
    default Map<UUID, String> coversOf(Collection<UUID> testIds) {
        return findCovers(testIds).stream()
                .collect(
                        Collectors.toMap(
                                CoverKey::ownerId, CoverKey::objectKey, (first, later) -> first));
    }

    /** By clip id, which is the id of a part, or of a group with a recording of its own. */
    default Map<UUID, String> clipCoversOf(Collection<UUID> clipIds) {
        return Stream.concat(findSectionCovers(clipIds).stream(), findGroupCovers(clipIds).stream())
                .collect(Collectors.toMap(CoverKey::ownerId, CoverKey::objectKey));
    }
}
