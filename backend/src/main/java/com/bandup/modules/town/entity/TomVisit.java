package com.bandup.modules.town.entity;

import com.bandup.modules.town.policy.VisitPolicy;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** What one person said to Tom on one Vietnamese day: how many lines, never the words. */
@Entity
@Table(schema = "town", name = "visit")
@IdClass(TomVisit.Key.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class TomVisit {
    public record Key(UUID userId, LocalDate day) {}

    @Id private UUID userId;
    @Id private LocalDate day;

    /** One per line. Empty after the first line was given back. */
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<UUID> requestIds = List.of();

    public boolean holds(UUID requestId) {
        return requestIds.contains(requestId);
    }

    public int linesLeft() {
        return VisitPolicy.LINES - requestIds.size();
    }

    public void add(UUID requestId) {
        // A new list, or the change goes unnoticed.
        var ids = new ArrayList<>(requestIds);
        ids.add(requestId);
        requestIds = ids;
    }

    public void remove(UUID requestId) {
        requestIds = requestIds.stream().filter(id -> !id.equals(requestId)).toList();
    }
}
