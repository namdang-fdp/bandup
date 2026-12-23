package com.bandup.modules.billing.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.billing.enumType.PlanPeriod;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

import lombok.Getter;

import org.hibernate.annotations.BatchSize;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** Changed by migrations only. */
@Entity
@Table(schema = "billing", name = "plan")
@Getter
public class Plan extends BaseEntity {
    public static final String FREE = "FREE";

    private String code;
    private String name;

    /** Per month; 0 for plans that cannot be bought. */
    private long priceVnd;

    @Enumerated(EnumType.STRING)
    private PlanPeriod period;

    @Column(name = "is_active")
    private boolean onSale;

    @OneToMany(mappedBy = "plan")
    @OrderBy("featureCode DESC")
    @BatchSize(size = 20)
    private List<PlanFeature> features = new ArrayList<>();

    public boolean isFree() {
        return code.equals(FREE);
    }

    public boolean isLifetime() {
        return period == PlanPeriod.LIFETIME;
    }

    public Optional<PlanFeature> feature(String featureCode) {
        return features.stream()
                .filter(feature -> feature.getFeatureCode().equals(featureCode))
                .findFirst();
    }
}
