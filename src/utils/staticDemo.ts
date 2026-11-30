export const isStaticDemo = import.meta.env.VITE_STATIC_DEMO !== 'false';

export function installStaticDemoApiGuard(): void {
  if (!isStaticDemo || typeof window === 'undefined') return;

  const originalFetch = window.fetch.bind(window);
  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const requestUrl = input instanceof Request ? input.url : String(input);
    const url = new URL(requestUrl, window.location.origin);

    if (url.origin === window.location.origin && url.pathname.startsWith('/api/')) {
      return new Response(
        JSON.stringify({
          code: 'STATIC_DEMO_API_UNAVAILABLE',
          error: '静态演示版暂未接入后端服务。',
          message: '该功能目前不可用；没有提交任何真实订单或请求。',
        }),
        {
          status: 503,
          statusText: 'Service Unavailable',
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    return originalFetch(input, init);
  }) as typeof window.fetch;
}
