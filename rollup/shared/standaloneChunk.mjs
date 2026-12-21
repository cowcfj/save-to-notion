// Rollup metadata 不一定包含 import(variable)，因此也檢查最終 AST。
export function standaloneChunk(bundle, fileName) {
  const chunks = Object.values(bundle).filter(item => item.type === 'chunk');
  const [entry] = chunks;
  if (
    chunks.length !== 1 ||
    !entry.isEntry ||
    bundle[fileName] !== entry ||
    entry.imports.length ||
    entry.dynamicImports.length
  ) {
    throw new Error(`${fileName} must be a single self-contained entry`);
  }
  return entry;
}

const functions = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
const calls = new Set(['CallExpression', 'NewExpression']);

// 只折疊可證明的布林短路，例如建置旗標替換後的 true === true。
function booleanValue(node, scope) {
  if (node?.type === 'Literal' && typeof node.value === 'boolean') return node.value;
  if (node?.type === 'Identifier') return scope.get(node.name)?.constant;
  if (node?.type === 'BinaryExpression' && node.operator === '===') {
    const left = booleanValue(node.left, scope);
    const right = booleanValue(node.right, scope);
    if (left !== undefined && right !== undefined) return left === right;
  }
  if (node?.type === 'LogicalExpression') {
    const left = booleanValue(node.left, scope);
    if (node.operator === '||' && left === true) return true;
    if (node.operator === '&&' && left === false) return false;
  }
}

function variableBinding(init, kind, scope) {
  if (functions.has(init?.type)) return { fn: init, scope };
  if (kind !== 'const') return undefined;
  if (init?.type === 'Identifier') return scope.get(init.name);
  return { constant: booleanValue(init, scope) };
}

// 先登記提升的函數，讓前面的 const 別名也能解析到宣告處的 scope。
function blockScope(body, outer) {
  const scope = new Map(outer);
  for (const statement of body) {
    if (statement.type === 'FunctionDeclaration' && statement.id) {
      scope.set(statement.id.name, { fn: statement, scope });
    }
  }
  for (const statement of body) {
    if (statement.type !== 'VariableDeclaration') continue;
    for (const { id, init } of statement.declarations) {
      if (id.type === 'Identifier') {
        scope.set(id.name, variableBinding(init, statement.kind, scope));
      } else {
        shadow(scope, id);
      }
    }
  }
  return scope;
}

function shadow(scope, pattern) {
  if (!pattern) return;
  if (pattern.type === 'Identifier') scope.delete(pattern.name);
  if (pattern.type === 'AssignmentPattern') shadow(scope, pattern.left);
  if (pattern.type === 'RestElement') shadow(scope, pattern.argument);
  if (pattern.type === 'ArrayPattern') {
    for (const element of pattern.elements) shadow(scope, element);
  }
  if (pattern.type === 'ObjectPattern') {
    for (const property of pattern.properties) shadow(scope, property.value ?? property);
  }
}

function localScope(node, outer) {
  if (node.type === 'Program' || node.type === 'BlockStatement')
    return blockScope(node.body, outer);
  if (node.type === 'CatchClause') {
    const scope = new Map(outer);
    shadow(scope, node.param);
    return scope;
  }
  if (
    node.type === 'ForStatement' ||
    node.type === 'ForInStatement' ||
    node.type === 'ForOfStatement'
  ) {
    const declaration = node.init ?? node.left;
    return declaration ? blockScope([declaration], outer) : outer;
  }
  if (!functions.has(node.type)) return outer;
  const scope = new Map(outer);
  for (const param of node.params) shadow(scope, param);
  return scope;
}

export function walkOutput(root, visit) {
  const constructed = new WeakSet();
  const invoked = new WeakSet();

  function followCall(node, scope) {
    if (node.callee.type !== 'Identifier') return;
    const binding = scope.get(node.callee.name);
    if (!binding?.fn || invoked.has(binding.fn)) return;
    invoked.add(binding.fn);
    walk(binding.fn, true, node, 'callee', binding.scope);
  }

  // new class { ... } 的欄位初始化與 constructor 會同步執行。
  function markConstructedMembers(node) {
    for (const member of node.body.body) {
      if (member.type === 'PropertyDefinition') constructed.add(member);
      if (member.kind === 'constructor') constructed.add(member.value);
    }
  }

  function walk(node, eager, parent, key, outer) {
    if (!node?.type) return;
    visit(node, eager, parent, key);
    const scope = eager ? localScope(node, outer) : outer;
    if (eager && calls.has(node.type)) followCall(node, scope);
    const callee = key === 'callee' && calls.has(parent.type);
    if (callee && node.type === 'ClassExpression' && parent.type === 'NewExpression') {
      markConstructedMembers(node);
    }
    // 直接呼叫的函數在目前作用域執行，注入回呼則延後到頁面中執行。
    const deferred = functions.has(node.type) && !callee && !constructed.has(node);
    walkChildren(node, eager && !deferred, scope);
  }

  function walkChildren(node, eager, scope) {
    const instanceField =
      node.type === 'PropertyDefinition' && !node.static && !constructed.has(node);
    const shortCircuit =
      eager && node.type === 'LogicalExpression' && booleanValue(node, scope) !== undefined;
    for (const [field, value] of Object.entries(node)) {
      if (!value || typeof value !== 'object') continue;
      // 不可達分支仍需掃描 import()。
      const immediate =
        eager && !(instanceField && field === 'value') && !(shortCircuit && field === 'right');
      if (Array.isArray(value)) {
        for (const child of value) walk(child, immediate, node, field, scope);
      } else {
        walk(value, immediate, node, field, scope);
      }
    }
  }
  walk(root, true);
}
