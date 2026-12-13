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

export function walkOutput(root, visit) {
  const constructed = new WeakSet();
  function walk(node, eager, parent, key) {
    if (!node?.type) return;
    visit(node, eager, parent, key);
    // new class { ... } 的欄位初始化與 constructor 會同步執行。
    if (node.type === 'ClassExpression' && parent.type === 'NewExpression' && key === 'callee') {
      for (const member of node.body.body) {
        if (member.type === 'PropertyDefinition') constructed.add(member);
        if (member.kind === 'constructor') constructed.add(member.value);
      }
    }
    // 直接呼叫的函數在目前作用域執行，注入回呼則延後到頁面中執行。
    const deferred =
      !constructed.has(node) &&
      ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(
        node.type
      ) &&
      !(key === 'callee' && ['CallExpression', 'NewExpression'].includes(parent.type));
    for (const [field, value] of Object.entries(node)) {
      if (!value || typeof value !== 'object') continue;
      const instanceField =
        !constructed.has(node) &&
        node.type === 'PropertyDefinition' &&
        !node.static &&
        field === 'value';
      const immediate = eager && !deferred && !instanceField;
      if (Array.isArray(value)) {
        for (const child of value) walk(child, immediate, node, field);
      } else {
        walk(value, immediate, node, field);
      }
    }
  }
  walk(root, true);
}
