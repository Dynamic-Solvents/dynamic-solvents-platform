export async function readBoundedFormData(request: Request, limit: number): Promise<FormData> {
  const type = request.headers.get("content-type");
  if (!type?.toLowerCase().startsWith("multipart/form-data;") || !request.body)
    throw new Error("Invalid multipart request.");
  const reader = request.body.getReader();
  const chunks: ArrayBuffer[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new Error("Upload exceeds size limit.");
      const copy = new Uint8Array(value.byteLength);
      copy.set(value);
      chunks.push(copy.buffer);
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  }
  return new Request(request.url, { method: "POST", headers: { "content-type": type }, body: new Blob(chunks) }).formData();
}
