declare module 'mammoth' {
  export type MammothMessage = { type: string; message: string };
  export type MammothResult = { value: string; messages: MammothMessage[] };
  export function convertToHtml(
    input: { arrayBuffer: ArrayBuffer } | { buffer: ArrayBuffer } | { path: string },
    options?: Record<string, unknown>,
  ): Promise<MammothResult>;
  export function extractRawText(
    input: { arrayBuffer: ArrayBuffer } | { buffer: ArrayBuffer } | { path: string },
  ): Promise<MammothResult>;
}
