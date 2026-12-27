package com.bandup.modules.control.repository;

import com.bandup.modules.control.entity.FeatureSwitch;
import com.bandup.modules.control.enumType.Feature;

import org.springframework.data.jpa.repository.JpaRepository;

public interface FeatureSwitchRepository extends JpaRepository<FeatureSwitch, Feature> {}
