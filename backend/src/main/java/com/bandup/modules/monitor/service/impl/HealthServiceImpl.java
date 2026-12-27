package com.bandup.modules.monitor.service.impl;

import com.bandup.infrastructure.health.ServiceHealthAdapter;
import com.bandup.infrastructure.health.ServiceHealthAdapter.Check;
import com.bandup.infrastructure.health.ServiceHealthAdapter.State;
import com.bandup.modules.monitor.service.HealthService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class HealthServiceImpl implements HealthService {
    /** One missed answer can be a restart. */
    private static final int MISSES = 3;

    ServiceHealthAdapter health;

    Map<String, Integer> missed = new ConcurrentHashMap<>();
    @NonFinal volatile List<Check> last = List.of();

    @Override
    public void check() {
        var checks = health.check();
        for (var check : checks) {
            if (check.state() == State.DOWN) missed.merge(check.service(), 1, Integer::sum);
            else missed.remove(check.service());
        }
        last = checks;
    }

    @Override
    public List<Check> latest() {
        if (last.isEmpty()) check();
        return last;
    }

    @Override
    public Set<String> down() {
        return missed.entrySet().stream()
                .filter(entry -> entry.getValue() >= MISSES)
                .map(Map.Entry::getKey)
                .collect(Collectors.toSet());
    }
}
