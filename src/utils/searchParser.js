export function tokenize(query) {
    const tokens = [];
    const regex = /("[^"]*")|\(|\)|OR|AND|-|[^\s"()|-]+/g;
    let match;
    while ((match = regex.exec(query)) !== null) {
        tokens.push(match[0]);
    }
    return tokens;
}

export function parseQuery(tokens) {
    let pos = 0;

    function peek() {
        return pos < tokens.length ? tokens[pos] : null;
    }

    function consume() {
        return tokens[pos++];
    }

    function parseOr() {
        let node = parseAnd();
        while (peek() === 'OR') {
            consume();
            let right = parseAnd();
            if (right) {
                node = { type: 'OR', left: node, right: right };
            }
        }
        return node;
    }

    function parseAnd() {
        let node = parseNot();
        if (!node) return null;

        while (pos < tokens.length) {
            let token = peek();
            if (token === ')' || token === 'OR') {
                break;
            }
            if (token === 'AND') {
                consume();
            }
            let right = parseNot();
            if (right) {
                node = { type: 'AND', left: node, right: right };
            } else {
                break;
            }
        }
        return node;
    }

    function parseNot() {
        let token = peek();
        if (!token) return null;
        if (token === '-') {
            consume();
            let child = parsePrimary();
            return child ? { type: 'NOT', child } : null;
        }
        return parsePrimary();
    }

    function parsePrimary() {
        let token = peek();
        if (!token) return null;
        if (token === '(') {
            consume();
            let node = parseOr();
            if (peek() === ')') consume();
            return node;
        }
        if (token === '-' || token === 'OR' || token === 'AND' || token === ')') {
            consume();
            return { type: 'TERM', value: token, isExact: false };
        }
        consume();
        if (token.startsWith('"') && token.endsWith('"') && token.length >= 2) {
            return { type: 'TERM', value: token.slice(1, -1), isExact: true };
        }
        return { type: 'TERM', value: token, isExact: false };
    }

    if (!tokens || tokens.length === 0) return null;
    return parseOr();
}

export function evaluateAST(ast, item) {
    if (!ast) return true;

    const searchableText = `${item.title} ${item.artist} ${item.album}`.toLowerCase();

    switch (ast.type) {
        case 'AND':
            return evaluateAST(ast.left, item) && evaluateAST(ast.right, item);
        case 'OR':
            return evaluateAST(ast.left, item) || evaluateAST(ast.right, item);
        case 'NOT':
            return !evaluateAST(ast.child, item);
        case 'TERM':
            return searchableText.includes(ast.value.toLowerCase());
        default:
            return true;
    }
}

export function extractItunesQueries(ast) {
    if (!ast) return [[]];

    switch (ast.type) {
        case 'OR':
            return [...extractItunesQueries(ast.left), ...extractItunesQueries(ast.right)];
        case 'AND': {
            const leftQ = extractItunesQueries(ast.left);
            const rightQ = extractItunesQueries(ast.right);
            if (leftQ.length === 0) return rightQ;
            if (rightQ.length === 0) return leftQ;
            const res = [];
            for (const l of leftQ) {
                for (const r of rightQ) {
                    res.push([...l, ...r]);
                }
            }
            return res;
        }
        case 'NOT':
            return [[]]; // Do not search iTunes for excluded words
        case 'TERM':
            return [[ast.value]];
        default:
            return [[]];
    }
}

export function getItunesQueryStrings(ast) {
    const rawQueries = extractItunesQueries(ast);
    const strings = rawQueries.map(arr => arr.join(' ').trim()).filter(s => s.length > 0);
    return Array.from(new Set(strings));
}
