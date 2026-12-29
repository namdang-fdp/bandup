import type { Span } from '@/lib/exam/passage-text';

const lettersOf = (piece: Element) => piece.firstChild as Text;
const startOf = (piece: Element) => Number(piece.getAttribute('data-at'));
const piecesOf = (box: Element) => [...box.querySelectorAll('[data-at]')];

/** Which letters of the passage a range of the page covers. Null when it covers none. */
export function spanOfRange(box: Element, range: Range): Span | null {
    let start: number | undefined;
    let end = 0;
    for (const piece of piecesOf(box)) {
        const letters = lettersOf(piece);
        if (!letters || !range.intersectsNode(letters)) continue;
        const at = startOf(piece);
        start ??=
            at + (range.startContainer === letters ? range.startOffset : 0);
        end =
            at +
            (range.endContainer === letters ? range.endOffset : letters.length);
    }
    return start !== undefined && start < end ? { start, end } : null;
}

/** Where the caret is, when it is in the passage. */
export function caretAt(box: Element, { anchorNode, anchorOffset }: Selection) {
    const piece = anchorNode?.parentElement?.closest('[data-at]');
    return piece && box.contains(piece) ? startOf(piece) + anchorOffset : null;
}

/** The page's own range for some letters, to know where they are drawn. */
export function rangeOf(box: Element, { start, end }: Span): Range | null {
    const on = piecesOf(box).filter((piece) => {
        const at = startOf(piece);
        return at < end && at + lettersOf(piece).length > start;
    });
    if (!on.length) return null;
    const [first, last] = [on[0], on.at(-1)!];
    const range = document.createRange();
    range.setStart(lettersOf(first), Math.max(0, start - startOf(first)));
    range.setEnd(
        lettersOf(last),
        Math.min(lettersOf(last).length, end - startOf(last)),
    );
    return range;
}

const steps: Record<string, [direction: string, granularity: string]> = {
    ArrowLeft: ['backward', 'character'],
    ArrowRight: ['forward', 'character'],
    ArrowUp: ['backward', 'line'],
    ArrowDown: ['forward', 'line'],
    Home: ['backward', 'lineboundary'],
    End: ['forward', 'lineboundary'],
};

/**
 * Moves the caret through text that cannot be edited, as an editor would. A field that can be
 * edited would bring the keyboard of a phone, spelling and input methods with it. False for a key
 * that does not move it.
 */
export function moveCaret(
    box: Element,
    { key, shiftKey, ctrlKey, altKey, metaKey }: KeyboardEvent,
) {
    const step = steps[key];
    const selection = document.getSelection();
    if (!step || !selection || metaKey) return false;
    const sideways = step[1] === 'character';
    const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
    selection.modify(
        shiftKey ? 'extend' : 'move',
        step[0],
        sideways && (ctrlKey || altKey) ? 'word' : step[1],
    );
    // Not out of the passage.
    if (!box.contains(selection.focusNode) && anchorNode && focusNode)
        selection.setBaseAndExtent(
            anchorNode,
            anchorOffset,
            focusNode,
            focusOffset,
        );
    return true;
}

/** Puts the caret at the first letter that is in sight. */
export function placeCaret(box: Element, top: number) {
    const pieces = piecesOf(box);
    const piece =
        pieces.find((one) => one.getBoundingClientRect().bottom > top) ??
        pieces[0];
    if (piece) document.getSelection()?.collapse(lettersOf(piece), 0);
}
