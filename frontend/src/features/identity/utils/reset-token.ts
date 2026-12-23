/** Takes the token out of the address, so it is not left in the history. */
export function consumeResetToken() {
    const token = location.hash.slice(1);
    if (location.hash)
        history.replaceState(history.state, '', location.pathname);
    return token;
}
