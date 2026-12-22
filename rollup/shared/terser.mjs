import terser from '@rollup/plugin-terser';

export function createTerserPlugin({
  dropConsole = false,
  dropDebugger = true,
  passes,
  pureFuncs,
  mangleReserved,
} = {}) {
  const compress = { drop_debugger: dropDebugger };
  if (pureFuncs?.includes('console.info') && pureFuncs?.includes('console.debug')) {
    compress.unsafe = true;
  }
  if (dropConsole) compress.drop_console = true;
  if (passes) compress.passes = passes;
  if (pureFuncs) compress.pure_funcs = pureFuncs;

  return terser({
    compress,
    ...(mangleReserved && { mangle: { reserved: mangleReserved } }),
    module: true,
    toplevel: true,
    format: { comments: false },
  });
}
