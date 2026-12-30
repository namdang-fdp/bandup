/** A key pressed there writes or chooses something, so it does not move anybody. */
export const isTyping = ({ target }: Event) =>
    target instanceof Element &&
    !!target.closest(
        'input, textarea, select, [contenteditable], [role=dialog], [role=alertdialog], [role=menu]',
    );
