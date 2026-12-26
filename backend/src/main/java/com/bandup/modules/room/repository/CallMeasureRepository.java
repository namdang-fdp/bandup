package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.CallMeasure;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;

public interface CallMeasureRepository extends JpaRepository<CallMeasure, LocalDate> {}
