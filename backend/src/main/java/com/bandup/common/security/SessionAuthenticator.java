package com.bandup.common.security;

import com.bandup.common.exception.CommonError;

import java.util.SortedSet;
import java.util.UUID;

/** The only seam between the web filter and the identity module, which implements it. */
public interface SessionAuthenticator {
    /** Body of GET /api/v1/auth/me. Permissions are the ones usable now, in a stable order. */
    record Principal(
            UUID id, String displayName, SortedSet<String> permissions, AdminAccess adminAccess) {}

    /** Either user or error is set. setCookie is a renewed session cookie for the browser. */
    record Session(Principal user, CommonError error, String setCookie) {}

    Session authenticate(String cookieValue);

    static String cookieName(String appUrl) {
        return (appUrl.startsWith("https://") ? "__Secure-" : "") + "bandup.session_token";
    }
}
