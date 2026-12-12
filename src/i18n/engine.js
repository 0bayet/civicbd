const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function toBnDigits(value) {
  return String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)]);
}

export function normalizeKey(text) {
  return String(text ?? "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/ /g, " ")
    .replace(/\u2026/g, "...")
    .replace(/\s+/g, " ")
    .trim();
}

export function createTranslator(dictionary, patterns = []) {
  const table = new Map();
  Object.entries(dictionary).forEach(([english, bangla]) => table.set(normalizeKey(english), bangla));
  return function translate(text) {
    const source = String(text ?? "");
    const key = normalizeKey(source);
    if (!key) return null;
    const lead = source.match(/^\s*/)[0];
    const trail = source.match(/\s*$/)[0];
    let result = table.get(key) ?? null;
    if (result === null) {
      for (const [pattern, build] of patterns) {
        const match = key.match(pattern);
        if (match) {
          result = build(...match.slice(1));
          break;
        }
      }
    }
    return result === null ? null : `${lead}${result}${trail}`;
  };
}

const ATTRIBUTES = ["placeholder", "title", "aria-label", "alt"];
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "NOSCRIPT", "CODE"]);

function skipped(node) {
  const element = node.nodeType === 1 ? node : node.parentElement;
  if (!element) return true;
  if (SKIP_TAGS.has(element.tagName)) return true;
  return Boolean(element.closest('[translate="no"]'));
}

export function createDomTranslator(translate, root = document.body) {
  const textRecords = new WeakMap();
  const attrRecords = new WeakMap();
  let active = false;

  function textNode(node) {
    if (skipped(node)) return;
    const record = textRecords.get(node);
    const value = node.nodeValue;
    if (record && value === record.bn) return;
    const bn = active ? translate(value) : null;
    if (bn === null || bn === value) {
      textRecords.delete(node);
      return;
    }
    textRecords.set(node, { en: value, bn });
    node.nodeValue = bn;
  }

  function attributes(element) {
    if (skipped(element)) return;
    let records = attrRecords.get(element);
    ATTRIBUTES.forEach((name) => {
      if (!element.hasAttribute(name)) return;
      const value = element.getAttribute(name);
      const record = records?.[name];
      if (record && value === record.bn) return;
      const bn = active ? translate(value) : null;
      if (bn === null || bn === value) {
        if (records) delete records[name];
        return;
      }
      if (!records) {
        records = {};
        attrRecords.set(element, records);
      }
      records[name] = { en: value, bn };
      element.setAttribute(name, bn);
    });
  }

  function walk(node) {
    if (node.nodeType === 3) {
      textNode(node);
      return;
    }
    if (node.nodeType !== 1) return;
    if (SKIP_TAGS.has(node.tagName)) return;
    attributes(node);
    node.childNodes.forEach(walk);
  }

  function restore(node) {
    if (node.nodeType === 3) {
      const record = textRecords.get(node);
      if (record && node.nodeValue === record.bn) node.nodeValue = record.en;
      textRecords.delete(node);
      return;
    }
    if (node.nodeType !== 1) return;
    const records = attrRecords.get(node);
    if (records) {
      Object.entries(records).forEach(([name, record]) => {
        if (node.getAttribute(name) === record.bn) node.setAttribute(name, record.en);
      });
      attrRecords.delete(node);
    }
    node.childNodes.forEach(restore);
  }

  const observer = new MutationObserver((mutations) => {
    if (!active) return;
    mutations.forEach((mutation) => {
      if (mutation.type === "characterData") textNode(mutation.target);
      else if (mutation.type === "attributes") attributes(mutation.target);
      else mutation.addedNodes.forEach(walk);
    });
  });

  return {
    start() {
      active = true;
      walk(root);
      observer.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
    },
    stop() {
      active = false;
      observer.disconnect();
      restore(root);
    },
  };
}
