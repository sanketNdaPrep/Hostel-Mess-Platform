/**
 * Logs how long one server-side step took, so a slow login can be traced to a stage
 * (auth call, profile lookup, ...) from the Vercel runtime logs.
 * Only the label, duration and function region are written: no emails, ids or cookies.
 */
export async function timed<T>(label: string, run: () => PromiseLike<T>): Promise<T> {
  const start = performance.now()
  try {
    return await run()
  } finally {
    const ms = Math.round(performance.now() - start)
    console.info('[timing] ' + label + ' ' + ms + 'ms region=' + (process.env.VERCEL_REGION ?? 'local'))
  }
}
