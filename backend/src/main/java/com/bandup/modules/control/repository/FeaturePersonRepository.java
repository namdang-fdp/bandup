package com.bandup.modules.control.repository;

import com.bandup.modules.control.entity.FeatureCount;
import com.bandup.modules.control.entity.FeaturePerson;
import com.bandup.modules.control.enumType.Feature;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FeaturePersonRepository extends JpaRepository<FeaturePerson, UUID> {
    List<FeaturePerson> findByFeatureCodeOrderByCreatedAtDesc(Feature feature);

    List<FeaturePerson> findByUserId(UUID userId);

    Optional<FeaturePerson> findByFeatureCodeAndUserId(Feature feature, UUID userId);

    @Query(
            """
            SELECT person.featureCode
            FROM FeaturePerson person
            WHERE person.userId = :userId
              AND (person.endsAt IS NULL OR person.endsAt > :now)
            """)
    List<Feature> findRunning(UUID userId, Instant now);

    @Query(
            """
            SELECT person.featureCode, count(person)
            FROM FeaturePerson person
            WHERE person.endsAt IS NULL OR person.endsAt > :now
            GROUP BY person.featureCode
            """)
    List<FeatureCount> countRunning(Instant now);
}
