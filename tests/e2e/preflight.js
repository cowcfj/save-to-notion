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
  let serviceWorkerUrl;
  let failure;

  try {
    context = await launchExtensionContext();
    const serviceWorker = await waitForExtensionServiceWorker(context);
    serviceWorkerUrl = serviceWorker.url();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    failure = new Error(`E2E preflight failed [環境啟動失敗]: ${detail}`, { cause: error });
  }

  try {
    await context?.close();
  } catch (cleanupError) {
    const detail = cleanupError instanceof Error ? cleanupError.message : String(cleanupError);

    if (failure) {
      failure.message += ` (context cleanup also failed: ${detail})`;
      failure.cleanupError = cleanupError;
    } else {
      failure = new Error(
        `E2E preflight failed [環境啟動失敗]: context cleanup failed: ${detail}`,
        { cause: cleanupError }
      );
    }
  }

  if (failure) {
    throw failure;
  }

  return serviceWorkerUrl;
}
