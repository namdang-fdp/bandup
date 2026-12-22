export type Support = 'checking' | 'ok' | 'no-mouse' | 'no-webgl';

const mouse = () => matchMedia('(any-hover: hover) and (any-pointer: fine)');

let webgl: boolean | undefined;

function drawsInk() {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    // The ink pass writes ids to a float buffer.
    const able =
        gl.getExtension('EXT_color_buffer_float') ??
        gl.getExtension('EXT_color_buffer_half_float');
    // Browsers only allow a few live contexts.
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !!able;
}

export function readSupport(): Support {
    // Browsers do not say whether there is a keyboard.
    if (!mouse().matches) return 'no-mouse';
    webgl ??= drawsInk();
    return webgl ? 'ok' : 'no-webgl';
}

export function subscribeSupport(onChange: () => void) {
    const query = mouse();
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
}
