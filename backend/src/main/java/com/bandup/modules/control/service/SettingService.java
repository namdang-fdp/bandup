package com.bandup.modules.control.service;

import com.bandup.modules.control.dto.response.SettingResponse;
import com.bandup.modules.control.enumType.Setting;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public interface SettingService {
    List<SettingResponse> list();

    List<SettingResponse> save(UUID actorId, Map<Setting, BigDecimal> amounts);
}
