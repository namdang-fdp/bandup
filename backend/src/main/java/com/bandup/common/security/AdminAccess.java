package com.bandup.common.security;

/** Whether the ADMIN role is usable in this session. Only GRANTED adds its permissions. */
public enum AdminAccess {
    /** Not an administrator. */
    NONE,
    /** Two-factor authentication has to be enabled first. */
    MFA_REQUIRED,
    /** The sign-in is too old: sign in again. */
    REAUTH_REQUIRED,
    GRANTED
}
