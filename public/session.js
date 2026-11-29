// File server hanya hidup di memori selama sesi; leave() menghapus semuanya.
// fs (opsional) = Module.FS milik Emscripten, nanti dipakai engine.
export function createSession(fs = null, fetcher = (...a) => fetch(...a)) {
  const files = new Map();
  let abort = new AbortController();

  function leave() {
    abort.abort();
    abort = new AbortController();
    for (const name of files.keys()) fs?.unlink('/' + name);
    files.clear();
  }

  async function join(info, onProgress = () => {}) {
    leave();
    const { signal } = abort;
    const needed = info.pwads.filter(f => !f.optional);
    try {
      for (const [i, file] of needed.entries()) {
        onProgress(file.name, i + 1, needed.length);
        if (!file.md5) throw new Error(`Server tidak mengirim MD5 untuk ${file.name}`);
        const res = await fetcher('/file?' + new URLSearchParams({ name: file.name, md5: file.md5 }), { signal });
        if (!res.ok) throw new Error(`${file.name}: ${await res.text()}`);
        const data = new Uint8Array(await res.arrayBuffer());
        signal.throwIfAborted();
        const name = file.name.toLowerCase();
        fs?.writeFile('/' + name, data);
        files.set(name, data);
      }
    } catch (e) {
      if (!signal.aborted) leave();
      throw e;
    }
    return [...files.keys()];
  }

  return { join, leave, files };
}
