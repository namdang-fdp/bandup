package com.bandup.modules.control.service;

import com.bandup.modules.control.dto.request.ChoosePersonRequest;
import com.bandup.modules.control.dto.response.FeaturePersonResponse;
import com.bandup.modules.control.dto.response.FeatureResponse;
import com.bandup.modules.control.enumType.FeatureLevel;

import java.util.List;
import java.util.UUID;

public interface FeatureService {
    List<FeatureResponse> list();

    List<FeatureResponse> setLevel(UUID actorId, String code, FeatureLevel level);

    boolean signUpOpen();

    List<FeaturePersonResponse> people(String code);

    List<FeaturePersonResponse> of(UUID userId);

    List<FeaturePersonResponse> choose(
            UUID actorId, String code, UUID userId, ChoosePersonRequest request);

    List<FeaturePersonResponse> drop(UUID actorId, String code, UUID userId);
}
