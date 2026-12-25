package com.bandup.modules.engagement.repository;

import com.bandup.modules.engagement.entity.LeagueMember;
import com.bandup.modules.engagement.enumType.Division;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface LeagueMemberRepository extends JpaRepository<LeagueMember, UUID> {
    @Modifying
    @Query(
            """
            INSERT INTO LeagueMember (userId, division) VALUES (:userId, :division)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(UUID userId, Division division);

    List<LeagueMember> findByJoinedAtIsNotNull();
}
