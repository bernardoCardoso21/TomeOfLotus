export async function uploadImage(
  articleId: string,
  file: File,
): Promise<string> {
  const form = new FormData();
  form.set('file', file);
  const response = await fetch(`/api/articles/${articleId}/images`, {
    method: 'POST',
    body: form,
  });
  if (!response.ok) throw new Error(`Upload refused: ${response.status}`);
  const { url } = await response.json();
  return url;
}
