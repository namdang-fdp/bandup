package com.bandup.modules.intake.service.impl;

import com.bandup.modules.intake.api.IntakeApi;
import com.bandup.modules.intake.api.dto.IntakePackageRef;
import com.bandup.modules.intake.entity.ItemPlace;
import com.bandup.modules.intake.repository.IntakePackageRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class IntakeApiServiceImpl implements IntakeApi {
    IntakePackageRepository packages;

    @Override
    public Map<UUID, IntakePackageRef> packagesOf(Collection<UUID> itemIds) {
        return packages.findSubmittedOf(itemIds).stream()
                .collect(
                        Collectors.toMap(
                                ItemPlace::itemId,
                                place -> new IntakePackageRef(place.packageId(), place.title())));
    }
}
