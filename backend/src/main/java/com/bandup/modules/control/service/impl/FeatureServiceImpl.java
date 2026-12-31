package com.bandup.modules.control.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.control.dto.request.ChoosePersonRequest;
import com.bandup.modules.control.dto.response.FeaturePersonResponse;
import com.bandup.modules.control.dto.response.FeatureResponse;
import com.bandup.modules.control.entity.FeatureCount;
import com.bandup.modules.control.entity.FeaturePerson;
import com.bandup.modules.control.entity.FeatureSwitch;
import com.bandup.modules.control.enumType.Feature;
import com.bandup.modules.control.enumType.FeatureLevel;
import com.bandup.modules.control.exception.ControlError;
import com.bandup.modules.control.policy.ControlDefaultsPolicy;
import com.bandup.modules.control.repository.FeaturePersonRepository;
import com.bandup.modules.control.repository.FeatureSwitchRepository;
import com.bandup.modules.control.service.ActionService;
import com.bandup.modules.control.service.FeatureService;

import jakarta.annotation.PostConstruct;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@EnableConfigurationProperties(ControlDefaultsPolicy.class)
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class FeatureServiceImpl implements FeatureService {
    FeatureSwitchRepository switches;
    FeaturePersonRepository people;
    ActionService actions;
    ControlDefaultsPolicy defaults;

    /** Before the first request, so a missing row can only mean a new feature. */
    @PostConstruct
    public void seed() {
        for (var feature : Feature.values()) {
            if (!switches.existsById(feature))
                switches.save(
                        new FeatureSwitch(feature, defaults.level(feature), null, Instant.now()));
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<FeatureResponse> list() {
        var counts =
                people.countRunning(Instant.now()).stream()
                        .collect(Collectors.toMap(FeatureCount::feature, FeatureCount::people));
        var rows =
                switches.findAllById(List.of(Feature.values())).stream()
                        .collect(Collectors.toMap(FeatureSwitch::getCode, row -> row));
        return Arrays.stream(Feature.values())
                .filter(FeatureServiceImpl::used)
                .map(feature -> {
                    var row = rows.get(feature);
                    return new FeatureResponse(
                            feature,
                            row.getLevel(),
                            counts.getOrDefault(feature, 0L),
                            feature.getParent(),
                            feature.isPersonal(),
                            row.getUpdatedBy(),
                            row.getUpdatedAt());
                })
                .toList();
    }

    @Override
    @Transactional
    public List<FeatureResponse> setLevel(UUID actorId, String code, FeatureLevel level) {
        var feature = known(code);
        if (level == FeatureLevel.CHOSEN && !feature.isPersonal())
            throw new ApiException(ControlError.LEVEL_NOT_POSSIBLE, null);
        var row = switches.findById(feature).orElseThrow();
        if (row.getLevel() != level) {
            actions.record(
                    actorId,
                    "FEATURE_LEVEL",
                    null,
                    feature + ": " + row.getLevel() + " → " + level);
            row.setLevel(level);
            row.setUpdatedBy(actorId);
            row.setUpdatedAt(Instant.now());
        }
        return list();
    }

    @Override
    @Transactional(readOnly = true)
    public boolean signUpOpen() {
        return switches.findById(Feature.SIGN_UP).orElseThrow().getLevel() == FeatureLevel.EVERYONE;
    }

    @Override
    @Transactional(readOnly = true)
    public List<FeaturePersonResponse> people(String code) {
        var feature = known(code);
        return people.findByFeatureCodeOrderByCreatedAtDesc(feature).stream()
                .map(FeatureServiceImpl::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<FeaturePersonResponse> of(UUID userId) {
        return people.findByUserId(userId).stream()
                .filter(row -> used(row.getFeatureCode()))
                .map(FeatureServiceImpl::toResponse)
                .toList();
    }

    @Override
    @Transactional
    public List<FeaturePersonResponse> choose(
            UUID actorId, String code, UUID userId, ChoosePersonRequest request) {
        var feature = known(code);
        if (!feature.isPersonal()) throw new ApiException(ControlError.LEVEL_NOT_POSSIBLE, null);
        var row =
                people.findByFeatureCodeAndUserId(feature, userId)
                        .orElseGet(() -> {
                            var added = new FeaturePerson();
                            added.setFeatureCode(feature);
                            added.setUserId(userId);
                            added.setCreatedBy(actorId);
                            return added;
                        });
        row.setEndsAt(request.endsAt());
        row.setNote(request.note() == null || request.note().isBlank() ? null : request.note());
        people.saveAndFlush(row);
        actions.record(
                actorId,
                "FEATURE_PERSON_ADDED",
                userId,
                feature + (request.endsAt() == null ? "" : " → " + request.endsAt()));
        return people(code);
    }

    @Override
    @Transactional
    public List<FeaturePersonResponse> drop(UUID actorId, String code, UUID userId) {
        var feature = known(code);
        people.findByFeatureCodeAndUserId(feature, userId)
                .ifPresent(row -> {
                    people.delete(row);
                    people.flush();
                    actions.record(actorId, "FEATURE_PERSON_REMOVED", userId, feature.name());
                });
        return people(code);
    }

    /** Its switch still exists, for the version before. */
    private static boolean used(Feature feature) {
        return feature != Feature.WORD_MEANINGS;
    }

    private static Feature known(String code) {
        return Arrays.stream(Feature.values())
                .filter(feature -> feature.name().equals(code))
                .findFirst()
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    private static FeaturePersonResponse toResponse(FeaturePerson row) {
        return new FeaturePersonResponse(
                row.getFeatureCode(),
                row.getUserId(),
                row.getEndsAt(),
                row.getNote(),
                row.getCreatedAt());
    }
}
