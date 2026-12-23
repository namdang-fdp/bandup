package com.bandup.modules.billing.repository;

import com.bandup.modules.billing.entity.PaymentOrder;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface PaymentOrderRepository extends JpaRepository<PaymentOrder, UUID> {}
