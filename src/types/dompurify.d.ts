declare module 'dompurify' {
  export type DOMPurifyConfig = {
    ALLOWED_TAGS?: string[];
    ALLOWED_ATTR?: string[];
    FORBID_TAGS?: string[];
    ALLOW_DATA_ATTR?: boolean;
    ALLOWED_URI_REGEXP?: RegExp;
    RETURN_DOM_FRAGMENT?: boolean;
  };

  interface DOMPurifyStatic {
    sanitize(dirty: string | Node, config?: DOMPurifyConfig): string;
  }

  const DOMPurify: DOMPurifyStatic;
  export default DOMPurify;
}
