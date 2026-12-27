package com.bandup.modules.monitor.event.listener;

import com.bandup.modules.billing.event.PaymentProblemEvent;
import com.bandup.modules.monitor.service.AlertService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PaymentProblemListener {
    AlertService alerts;

    @ApplicationModuleListener
    void on(PaymentProblemEvent event) {
        alerts.payment(event.orderCode());
    }
}
