import type { RefObject } from 'react';
import { useEffect, useState } from 'react';

type HighlightRegistry = {
  set: (name: string, highlight: unknown) => void;
  delete: (name: string) => void;
};

type HighlightConstructor = new (...ranges: Range[]) => unknown;

function isHighlightRegistry(value: unknown): value is HighlightRegistry {
  if (typeof value !== 'object' || value === null) return false;
  return 'set' in value && typeof value.set === 'function' &&
    'delete' in value && typeof value.delete === 'function';
}

function isHighlightConstructor(value: unknown): value is HighlightConstructor {
  return typeof value === 'function';
}

/**
 * Highlights every occurrence of the current search term inside rendered
 * HTML content. Uses the CSS Custom Highlight API when available and still
 * reports a match count when it is not.
 */
export function useContentSearch(ref: RefObject<HTMLElement | null>, query: string, contentKey?: string | number): number {
  const [count, setCount] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: contentKey invalidates the DOM after a renderer swaps content.
  useEffect(() => {
    const root = ref.current;
    const css = Reflect.get(globalThis, 'CSS');
    const highlights = css && Reflect.get(css, 'highlights');
    const registry = isHighlightRegistry(highlights) ? highlights : undefined;
    registry?.delete('viewer-search');
    setCount(0);
    const needle = query.trim().toLowerCase();
    if (!root || !needle) return;

    const ranges: Range[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/.test(parent.tagName)) return NodeFilter.FILTER_REJECT;
        return (node.nodeValue ?? '').trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });

    let node = walker.nextNode();
    while (node) {
      const text = node.nodeValue ?? '';
      const haystack = text.toLowerCase();
      let index = haystack.indexOf(needle);
      while (index >= 0) {
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + needle.length);
        ranges.push(range);
        index = haystack.indexOf(needle, index + needle.length);
      }
      node = walker.nextNode();
    }

    setCount(ranges.length);
    const highlightConstructor = Reflect.get(globalThis, 'Highlight');
    const HighlightCtor = isHighlightConstructor(highlightConstructor) ? highlightConstructor : undefined;
    if (registry && HighlightCtor && ranges.length > 0) {
      registry.set('viewer-search', new HighlightCtor(...ranges));
      const first = ranges[0];
      const element = first.startContainer.parentElement;
      element?.scrollIntoView({ block: 'center', inline: 'nearest' });
    }
    return () => {
      registry?.delete('viewer-search');
    };
  }, [ref, query, contentKey]);

  return count;
}
