package com.bandup.modules.practice.speaking.repository;

import com.bandup.modules.practice.speaking.entity.VoiceSample;

import org.springframework.data.jpa.repository.JpaRepository;

public interface VoiceSampleRepository extends JpaRepository<VoiceSample, String> {}
