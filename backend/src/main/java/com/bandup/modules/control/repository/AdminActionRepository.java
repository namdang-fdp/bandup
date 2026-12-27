package com.bandup.modules.control.repository;

import com.bandup.modules.control.entity.AdminAction;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface AdminActionRepository extends JpaRepository<AdminAction, UUID> {
    Page<AdminAction> findByTargetId(UUID targetId, Pageable page);
}
