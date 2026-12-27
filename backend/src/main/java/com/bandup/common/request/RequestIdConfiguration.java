package com.bandup.common.request;

import org.slf4j.MDC;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.task.TaskDecorator;

@Configuration(proxyBeanMethods = false)
class RequestIdConfiguration {
    /**
     * Listeners run after the request, on other threads. They keep its id, and so do the jobs they
     * enqueue: JobRunr stores the MDC with a job.
     */
    @Bean
    TaskDecorator requestId() {
        return task -> {
            String id = MDC.get(RequestLogFilter.MDC_KEY);
            if (id == null) return task;
            return () -> {
                MDC.put(RequestLogFilter.MDC_KEY, id);
                try {
                    task.run();
                } finally {
                    MDC.remove(RequestLogFilter.MDC_KEY);
                }
            };
        };
    }
}
