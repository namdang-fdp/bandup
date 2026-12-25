package com.bandup.modules.identity.api.dto;

/**
 * Someone who may get a mail. Only the auth service knows the address.
 *
 * @param authUserId the account's id in the auth service
 * @param locale the language of the interface: vi, the default, or en
 */
public record MailRecipient(String authUserId, String displayName, String locale) {}
