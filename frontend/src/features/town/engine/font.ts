/** Signs are drawn once, so their font must be ready first. Without it they use a fallback font. */
export async function loadFont(family: string) {
    // The text makes the browser fetch the Vietnamese part of the font too.
    await document.fonts
        .load(`800 64px ${family}`, 'Ngõ Bậc cà phê')
        .catch(() => {});
}
