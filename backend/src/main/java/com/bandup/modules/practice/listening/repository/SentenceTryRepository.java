package com.bandup.modules.practice.listening.repository;

import com.bandup.modules.practice.listening.entity.SentenceTry;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface SentenceTryRepository extends JpaRepository<SentenceTry, UUID> {}
