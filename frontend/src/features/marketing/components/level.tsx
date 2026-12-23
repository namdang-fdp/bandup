export function Level({ children }: { children: 'B1' | 'B2' | 'C1' }) {
    return (
        <span className="level" data-level={children}>
            {children}
        </span>
    );
}
