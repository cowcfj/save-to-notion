export async function runE2EPreflight({
  buildEnv,
  launchExtensionContext,
  waitForExtensionServiceWorker,
}) {
  if (buildEnv?.ENABLE_ACCOUNT !== true) {
    throw new Error(
      `E2E preflight failed [build configuration mismatch]: ENABLE_ACCOUNT must be true (received ${String(buildEnv?.ENABLE_ACCOUNT)})`
    );
  }

  let context;
  try {
    context = await launchExtensionContext();
    const serviceWorker = await waitForExtensionServiceWorker(context);
    return serviceWorker.url();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`E2E preflight failed [環境啟動失敗]: ${detail}`, { cause: error });
  } finally {
    await context?.close();
  }
}
