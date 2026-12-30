package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.AlleyChoice;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.Set;
import java.util.UUID;

public interface AlleyChoiceRepository extends JpaRepository<AlleyChoice, UUID> {
    /** Those of them who show nothing but their name. */
    @Query("SELECT c.userId FROM AlleyChoice c WHERE c.nameOnly AND c.userId IN :userIds")
    Set<UUID> findNameOnly(Collection<UUID> userIds);
}
