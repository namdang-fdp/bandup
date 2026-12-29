package com.bandup.modules.identity.repository;

import com.bandup.modules.identity.entity.AccountErasureStep;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AccountErasureStepRepository extends JpaRepository<AccountErasureStep, UUID> {
    List<AccountErasureStep> findByErasureIdOrderByPosition(UUID erasureId);

    Optional<AccountErasureStep> findByErasureIdAndPart(UUID erasureId, String part);
}
