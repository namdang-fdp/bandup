/** The key that does the same as the button around it. Phones have no use for it. */
export const Key = ({ name }: { name: string }) => (
    <kbd
        aria-hidden
        className="rounded-md border border-current/30 px-1.5 font-sans text-xs opacity-70 pointer-coarse:hidden"
    >
        {name}
    </kbd>
);
