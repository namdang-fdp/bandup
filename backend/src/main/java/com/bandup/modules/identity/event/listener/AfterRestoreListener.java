package com.bandup.modules.identity.event.listener;

import com.bandup.modules.identity.service.AccountErasureService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationContext;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * The command for right after the database came back from a backup, see
 * docs/operations/delete-account.md. It does its work and ends the program.
 */
@Slf4j
@Component
@ConditionalOnBooleanProperty("bandup.erasure.after-restore")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
class AfterRestoreListener {
    AccountErasureService erasures;
    ApplicationContext context;

    @EventListener(ApplicationReadyEvent.class)
    void run() {
        var done = erasures.afterRestore();
        log.info("{} accounts will be deleted again", done.again());
        done.takenBack()
                .forEach(userId ->
                        log.warn(
                                "User {} was waiting to be deleted; still locked, order it again"
                                        + " or unlock the account",
                                userId));
        System.exit(SpringApplication.exit(context));
    }
}
