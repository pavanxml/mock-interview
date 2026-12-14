import { type Summary } from './model';
export async function request<T = Summary>(path: string, data?: object): Promise<T> {
  const result = await fetch('/api/v1/' + path, {
    cache: 'no-store',
    signal: AbortSignal.timeout(25000),
    ...(data
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }
      : {}),
  }).catch(() => null);
  const body = await result?.json().catch(() => null);
  if (result?.status === 401 && path !== 'login') location.replace('/');
  if (!result?.ok || !body)
    throw new Error(
      body?.message || 'Connection interrupted. Check your connection and try again.'
    );
  return body;
}
export async function pdf(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || !file.size) return undefined;
  if (file.type !== 'application/pdf' || file.size > 2097152)
    throw new Error('Choose a PDF up to 2 MB.');
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('Unable to read this file.'));
    reader.readAsDataURL(file);
  });
}
