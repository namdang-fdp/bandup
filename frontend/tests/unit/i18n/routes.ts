import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import * as groups from '@/i18n/text-groups';

/**
 * Reads the source of the app, without running it, to learn which texts the client components of
 * a route use and which texts its layouts and its page give them with `<Texts names={…}>`.
 */

const src = fileURLToPath(new URL('../../../src', import.meta.url));
const app = join(src, 'app');

type Module = {
    client: boolean;
    imports: string[];
    /** Paths of the messages. '' is all of them. */
    uses: string[];
    /** The names of every `<Texts>`, and whether it is inside another one. */
    gives: { names: string[]; nested: boolean }[];
    /** Whether anything in this file is drawn around its `<Texts>`. */
    outside: boolean;
};

const files = new Map<string, Module>();

function findFile(from: string, name: string) {
    const base = name.startsWith('@/')
        ? join(src, name.slice(2))
        : name.startsWith('.')
          ? resolve(dirname(from), name)
          : undefined;
    return (
        base &&
        [
            base,
            `${base}.tsx`,
            `${base}.ts`,
            join(base, 'index.ts'),
            join(base, 'index.tsx'),
        ].find(
            (file) =>
                /\.tsx?$/.test(file) &&
                existsSync(file) &&
                statSync(file).isFile(),
        )
    );
}

const under = (...parts: string[]) => parts.filter(Boolean).join('.');

/** Knows which words a variable can hold. Takes seconds to start, so only once. */
let types: ts.Program | undefined;
function programFor() {
    if (types) return types;
    const config = join(src, '../tsconfig.json');
    const { options, fileNames } = ts.parseJsonConfigFileContent(
        ts.readConfigFile(config, ts.sys.readFile).config,
        ts.sys,
        dirname(config),
    );
    types = ts.createProgram(
        fileNames.filter((file) => file.startsWith(src)),
        { ...options, incremental: false },
    );
    types.getTypeChecker(); // Also lets every node know its parent.
    return types;
}

/** Where a constant gets its value. */
function variableOf(node: ts.Identifier) {
    const from = programFor()
        .getTypeChecker()
        .getSymbolAtLocation(node)?.valueDeclaration;
    return from &&
        ts.isVariableDeclaration(from) &&
        !!(from.parent.flags & ts.NodeFlags.Const)
        ? from
        : undefined;
}

/** `code as 'UNKNOWN'` pleases TypeScript and says nothing about the word itself. */
function pretends(node: ts.Node): boolean {
    if (
        ts.isAsExpression(node) &&
        ts.isLiteralTypeNode(node.type) &&
        ts.isStringLiteral(node.type.literal)
    )
        return true;
    if (ts.isIdentifier(node)) {
        const from = variableOf(node);
        return (
            !!from?.initializer &&
            !ts.isFunctionLike(from.initializer) &&
            from !== node.parent &&
            pretends(from.initializer)
        );
    }
    return !!ts.forEachChild(node, (child) => pretends(child) || undefined);
}

/** The words the type of an expression allows. Undefined for just any string. */
function wordsOf(node: ts.Expression) {
    if (pretends(node)) return undefined;
    const checker = programFor().getTypeChecker();
    const exact = checker.getTypeAtLocation(node);
    const type = checker.getBaseConstraintOfType(exact) ?? exact;
    const parts = type.isUnion() ? type.types : [type];
    return parts.every((part) => part.isStringLiteral())
        ? parts.map((part) => part.value)
        : undefined;
}

/** The keys an expression can be. Undefined when only running it tells. */
function keysOf(node: ts.Expression): string[] | undefined {
    if (ts.isParenthesizedExpression(node)) return keysOf(node.expression);
    // The type in a cast is often only there to please TypeScript.
    if (ts.isAsExpression(node)) return keysOf(node.expression);
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isTemplateExpression(node)) {
        // When `name` can be any word, `skill.${name}.title` can be anything below `skill`.
        const start = node.head.text;
        if (start.includes('.'))
            return wordsOf(node) ?? [start.slice(0, start.lastIndexOf('.'))];
        const [first] = node.templateSpans;
        return (
            wordsOf(node) ??
            (!start && first.literal.text.startsWith('.')
                ? wordsOf(first.expression)
                : undefined)
        );
    }
    if (ts.isConditionalExpression(node)) {
        const yes = keysOf(node.whenTrue);
        const no = keysOf(node.whenFalse);
        return yes && no && [...yes, ...no];
    }
    const from = ts.isIdentifier(node) && variableOf(node);
    return (
        wordsOf(node) ??
        (from && from.initializer ? keysOf(from.initializer) : undefined)
    );
}

const asks = (node: ts.Node): node is ts.CallExpression =>
    ts.isCallExpression(node) &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === 'useTranslations';

/** Follows `t` in `t('key')`, `t.rich('key')` and the like. */
function usesOf(call: ts.CallExpression): string[] {
    const [name] = call.arguments;
    const spaces = (name ? keysOf(name) : ['']) ?? [''];
    const all = (keys?: string[]) =>
        spaces.flatMap((space) =>
            (keys ?? ['']).map((key) => under(space, key)),
        );
    const keyIn = (use: ts.Node) =>
        ts.isCallExpression(use.parent) && use.parent.expression === use
            ? all(use.parent.arguments[0] && keysOf(use.parent.arguments[0]))
            : undefined;

    const holder = call.parent;
    if (!ts.isVariableDeclaration(holder) || !ts.isIdentifier(holder.name))
        return keyIn(call) ?? all();

    const { text } = holder.name;
    let scope: ts.Node = holder;
    while (!ts.isBlock(scope) && !ts.isSourceFile(scope)) scope = scope.parent;
    const found: string[] = [];
    (function visit(node: ts.Node) {
        if (
            node !== scope &&
            ts.isBlock(node) &&
            node.statements.some(
                (statement) =>
                    ts.isVariableStatement(statement) &&
                    statement.declarationList.declarations.some(
                        ({ name }) =>
                            ts.isIdentifier(name) && name.text === text,
                    ),
            )
        )
            return; // Another variable of the same name.
        if (
            ts.isIdentifier(node) &&
            node.text === text &&
            node !== holder.name &&
            !(
                ts.isPropertyAccessExpression(node.parent) &&
                node.parent.name === node
            ) &&
            !(
                (ts.isPropertyAssignment(node.parent) ||
                    ts.isJsxAttribute(node.parent)) &&
                node.parent.name === node
            ) &&
            // The dependencies of a hook only compare it.
            !ts.isArrayLiteralExpression(node.parent)
        ) {
            const use = ts.isPropertyAccessExpression(node.parent)
                ? node.parent
                : node;
            // Whoever gets `t` itself may read anything.
            found.push(...(keyIn(use) ?? all()));
        }
        ts.forEachChild(node, visit);
    })(scope);
    return found;
}

function namesIn(node: ts.Expression): string[] {
    if (ts.isArrayLiteralExpression(node))
        return node.elements.flatMap(namesIn);
    if (ts.isSpreadElement(node)) return namesIn(node.expression);
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isIdentifier(node) && node.text in groups)
        return [...groups[node.text as keyof typeof groups]];
    throw new Error(`Write the names of <Texts> out: ${node.getText()}`);
}

function read(file: string): Module {
    const known = files.get(file);
    if (known) return known;
    const source = programFor().getSourceFile(file)!;
    const [first] = source.statements;
    const found: Module = {
        client:
            !!first &&
            ts.isExpressionStatement(first) &&
            ts.isStringLiteral(first.expression) &&
            first.expression.text === 'use client',
        imports: [],
        uses: [],
        gives: [],
        outside: false,
    };
    files.set(file, found);
    const follow = (name?: ts.Expression) => {
        if (!name || !ts.isStringLiteralLike(name)) return;
        const target = findFile(file, name.text);
        if (target) found.imports.push(target);
    };
    (function visit(node: ts.Node) {
        if (ts.isImportDeclaration(node)) {
            const names = node.importClause?.namedBindings;
            const typesOnly =
                node.importClause?.isTypeOnly ||
                (!node.importClause?.name &&
                    !!names &&
                    ts.isNamedImports(names) &&
                    names.elements.every((element) => element.isTypeOnly));
            if (!typesOnly) follow(node.moduleSpecifier);
        } else if (ts.isExportDeclaration(node)) {
            if (!node.isTypeOnly) follow(node.moduleSpecifier);
        } else if (
            ts.isCallExpression(node) &&
            node.expression.kind === ts.SyntaxKind.ImportKeyword
        ) {
            follow(node.arguments[0]);
        } else if (asks(node)) {
            found.uses.push(...usesOf(node));
        } else if (
            ts.isJsxOpeningElement(node) &&
            node.tagName.getText() === 'Texts'
        ) {
            let nested = false;
            let parent: ts.Node = node.parent.parent;
            while (!ts.isFunctionLike(parent)) {
                if (ts.isJsxElement(parent)) {
                    if (parent.openingElement.tagName.getText() === 'Texts')
                        nested = true;
                    else found.outside = true;
                }
                parent = parent.parent;
            }
            const names = node.attributes.properties.flatMap((attribute) =>
                ts.isJsxAttribute(attribute) &&
                attribute.name.getText() === 'names' &&
                attribute.initializer &&
                ts.isJsxExpression(attribute.initializer) &&
                attribute.initializer.expression
                    ? namesIn(attribute.initializer.expression)
                    : [],
            );
            found.gives.push({ names, nested });
        }
        ts.forEachChild(node, visit);
    })(source);
    return found;
}

/** The texts the client components of a file use, each with the files that use it. */
export function usedBy(entry: string, without: string[] = []) {
    const uses = new Map<string, Set<string>>();
    const seen = new Set<string>();
    (function walk(file: string, inClient: boolean) {
        if (without.some((name) => file.endsWith(name))) return;
        const found = read(file);
        const client = inClient || found.client;
        const visit = `${client} ${file}`;
        if (seen.has(visit)) return;
        seen.add(visit);
        if (client)
            for (const path of found.uses)
                uses.set(
                    path,
                    (uses.get(path) ?? new Set()).add(relative(src, file)),
                );
        found.imports.forEach((next) => walk(next, client));
    })(join(app, entry), false);
    return uses;
}

export const givenBy = (entry: string) => read(join(app, entry)).gives;
export const drawsOutside = (entry: string) => read(join(app, entry)).outside;

/** Everything Next.js draws by itself, from the folder of the app. */
export const entries = readdirSync(app, { recursive: true, encoding: 'utf8' })
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) =>
        /(^|\/)(page|layout|template|loading|error|not-found|default)\.tsx$/.test(
            file,
        ),
    )
    .sort();

/** The layouts around a file, the outer ones first. */
export function layoutsOf(entry: string) {
    const folders = entry.split('/').slice(0, -1);
    return [
        '',
        ...folders.map((_, i) => `${folders.slice(0, i + 1).join('/')}/`),
    ]
        .map((folder) => `${folder}layout.tsx`)
        .filter((layout) => layout !== entry && entries.includes(layout));
}

/** `room` gives everything below it, `room.*` only the texts directly under it. */
export const covers = (given: readonly string[], path: string) =>
    given.some((name) =>
        name.endsWith('.*')
            ? path.startsWith(name.slice(0, -1)) &&
              !path.slice(name.length - 1).includes('.')
            : path === name || path.startsWith(`${name}.`),
    );
