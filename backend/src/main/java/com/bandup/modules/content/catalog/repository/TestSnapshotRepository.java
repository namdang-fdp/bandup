package com.bandup.modules.content.catalog.repository;

import com.bandup.modules.content.catalog.entity.TestSnapshot;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Set;
import java.util.UUID;

public interface TestSnapshotRepository extends JpaRepository<TestSnapshot, UUID> {
    /** Newest first. Ids are UUIDv7, so they sort by time. */
    List<TestSnapshot> findByTestIdOrderByIdDesc(UUID testId);

    @Query("SELECT COUNT(s) > 0 FROM TestSnapshot s WHERE :objectKey MEMBER OF s.objectKeys")
    boolean existsByObjectKey(String objectKey);

    @Query("SELECT DISTINCT k FROM TestSnapshot s JOIN s.objectKeys k WHERE s.testId = :testId")
    Set<String> findObjectKeys(UUID testId);
}
