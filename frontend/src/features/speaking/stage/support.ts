/** Without a graphics card a face moves once a second, which is worse than none. */
const SLOW = /swiftshader|llvmpipe|softpipe|software|basic render/i;

let answer: boolean | undefined;

/** Whether this computer can draw the room. Asked once, because browsers limit such questions. */
export function canDraw(): boolean {
    if (answer !== undefined) return answer;
    try {
        const gl = document.createElement('canvas').getContext('webgl2');
        const info = gl?.getExtension('WEBGL_debug_renderer_info');
        const card = String(
            gl?.getParameter(
                info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER,
            ) ?? '',
        );
        answer =
            !!gl &&
            Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) >= 4096 &&
            !SLOW.test(card);
        gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
        answer = false;
    }
    return answer;
}
