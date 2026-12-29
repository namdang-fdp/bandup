package com.bandup.modules.identity.mapper;

import com.bandup.modules.identity.dto.response.ErasureResponse;
import com.bandup.modules.identity.entity.AccountErasure;
import com.bandup.modules.identity.entity.AccountErasureStep;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.util.List;

@Mapper(componentModel = "spring")
public interface ErasureMapper {
    @Mapping(target = "orderedAt", source = "order.createdAt")
    ErasureResponse toResponse(AccountErasure order, List<AccountErasureStep> steps);
}
