package com.bandup.modules.billing.mapper;

import com.bandup.modules.billing.dto.response.AdminOrderResponse;
import com.bandup.modules.billing.dto.response.OrderResponse;
import com.bandup.modules.billing.entity.PaymentOrder;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface OrderMapper {
    @Mapping(target = "planCode", source = "plan.code")
    @Mapping(target = "planName", source = "plan.name")
    OrderResponse toResponse(PaymentOrder order);

    @Mapping(target = "planCode", source = "plan.code")
    @Mapping(target = "planName", source = "plan.name")
    AdminOrderResponse toAdminResponse(PaymentOrder order);
}
