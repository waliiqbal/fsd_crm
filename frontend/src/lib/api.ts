export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

let onLoggedOut = () => {};
/** Called when the server says the login has ended. */
export const setLoggedOutHandler = (handler: () => void) => {
  onLoggedOut = handler;
};

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined || isForm ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('No connection to the server. Check the internet and try again', 0);
  }
  const text = await response.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    throw new ApiError('The server is not answering. Try again in a minute', response.status);
  }
  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login') onLoggedOut();
    if (response.status === 413) throw new ApiError('The file is too big. 10 MB is the most', 413);
    if (response.status === 429) throw new ApiError('Too many tries. Wait a minute', 429);
    const message = (data as { message?: string } | undefined)?.message;
    throw new ApiError(response.status < 500 || response.status === 502 || response.status === 503 ? message || 'Something went wrong' : 'Something went wrong on the server', response.status);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => send<T>('GET', path),
  post: <T = void>(path: string, body: unknown = {}) => send<T>('POST', path, body),
  put: <T = void>(path: string, body: unknown) => send<T>('PUT', path, body),
  patch: <T = void>(path: string, body: unknown) => send<T>('PATCH', path, body),
  delete: (path: string) => send<void>('DELETE', path),
};

/** Builds "?a=1&b=2" from the values that are set. */
export function query(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value) params.set(key, String(value));
  const text = params.toString();
  return text && `?${text}`;
}
