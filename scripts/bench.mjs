import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Draws the bench at rest as RGBA pixels, with the module the website runs. */
export async function drawBench(labs, width, height, dot) {
  const [code, letters] = await Promise.all(['lab.wasm', 'letters.bin'].map((file) => readFile(join(labs, 'src/bench', file))));
  const { instance } = await WebAssembly.instantiate(code, {});
  const lab = instance.exports;
  lab.__wasm_call_ctors?.();
  const reserve = (size) => {
    const pointer = lab.blood_alloc(size, 16) >>> 0;
    if (!pointer) throw new Error('The bench ran out of memory');
    return pointer;
  };

  const id = lab.lab_open();
  const masks = reserve(letters.length);
  new Uint8Array(lab.memory.buffer, masks, letters.length).set(letters);
  if (!lab.lab_letters(id, masks, letters.length)) throw new Error('The bench refused its letters');
  if (!lab.lab_rest(id, 0)) throw new Error('The bench did not come to rest');
  const pixels = reserve(width * height * 4);
  lab.lab_frame(id, width, height, 0, 0, 0.5, 0.5, 0, dot, pixels, width * height);
  return Buffer.from(new Uint8Array(lab.memory.buffer, pixels, width * height * 4));
}
