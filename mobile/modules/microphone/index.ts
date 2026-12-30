import { NativeModule, requireNativeModule } from 'expo';

declare class FocusModule extends NativeModule<{ onLost: () => void }> {
    /** Takes the sound of the phone. False when somebody else needs it now, such as a call. */
    hold(): boolean;
    release(): void;
}

export const focus = requireNativeModule<FocusModule>('BandUpFocus');
