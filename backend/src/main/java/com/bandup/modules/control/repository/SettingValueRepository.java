package com.bandup.modules.control.repository;

import com.bandup.modules.control.entity.SettingValue;
import com.bandup.modules.control.enumType.Setting;

import org.springframework.data.jpa.repository.JpaRepository;

public interface SettingValueRepository extends JpaRepository<SettingValue, Setting> {}
