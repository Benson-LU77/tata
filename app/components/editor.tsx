"use client";

import { useEffect, useRef } from "react";
import { Annotation, Compartment, EditorState, Prec, StateEffect, StateField, RangeSet, RangeSetBuilder } from "@codemirror/state";
import {
  EditorView,
  keymap,
  Decoration,
  WidgetType,
  drawSelection,
} from "@codemirror/view";
import type { DecorationSet } from "@codemirror/view";
import { history, defaultKeymap, historyKeymap, indentWithTab } from "@codemirror/commands";
import { syntaxHighlighting, HighlightStyle, syntaxTree } from "@codemirror/language";
import { autocompletion, closeCompletion, completionStatus, currentCompletions, moveCompletionSelection, startCompletion } from "@codemirror/autocomplete";
import { tooltips } from "@codemirror/view";
import type { CompletionContext, Completion } from "@codemirror/autocomplete";
import { markdown, markdownLanguage, markdownKeymap } from "@codemirror/lang-markdown";
import { stampRows, stampMenu } from "../lib/city/sprites/stamps";
import { tags } from "@lezer/highlight";
import { markUnder, sentenceAt, sentenceUnder } from "../lib/notes/sentence";

/** marks a doc swap that came from opening another page — it is not
 *  an edit, and reporting it as one marked fresh pages dirty and armed
 *  saves for text nobody typed */
const External = Annotation.define<boolean>();

export type EditorApi = {
  toggle: (kind: "list" | "todo" | "heading") => void;
  getSelection: () => string;
  /** a page that cannot be written has no caret: a tap marks the sentence it
   *  lands on. False, and nothing marked, where there is none */
  pick: (x: number, y: number, word?: boolean) => boolean;
  /** let go of what was marked */
  unpick: () => void;
  /** the sentence the caret stands in, or the one just finished */
  sentence: () => string;
  focus: () => void;
  cursorToEnd: () => void;
  /** open the tray "/" opens, without the "/" */
  stamps: () => void;
  /** insert text at the cursor */
  insert: (text: string) => void;
};

/* ---------- live-preview highlighting ---------- */

const noteHighlight = HighlightStyle.define([
  { tag: tags.heading1, class: "nh1" },
  { tag: tags.heading2, class: "nh2" },
  { tag: tags.heading3, class: "nh3" },
  /* the page's own timestamp rides on h6 — a leaf block, so the first
     thing you write is its own paragraph and never a quotation */
  { tag: tags.heading6, class: "nstamp" },
  { tag: tags.strong, class: "nstrong" },
  { tag: tags.emphasis, class: "nem" },
  { tag: tags.quote, class: "nquote" },
  { tag: tags.processingInstruction, class: "nmark" },
  { tag: tags.contentSeparator, class: "nrule" },
  { tag: tags.monospace, class: "ncode" },
]);

/* ---------- clickable task checkboxes ---------- */

class TaskBox extends WidgetType {
  constructor(readonly checked: boolean) {
    super();
  }
  eq(other: TaskBox) {
    return other.checked === this.checked;
  }
  toDOM() {
    const el = document.createElement("span");
    el.className = "cm-taskbox" + (this.checked ? " done" : "");
    return el;
  }
  ignoreEvent() {
    return false;
  }
}

const TASK_RE = /^(\s*)- \[( |x)\] /;

function buildTaskDecorations(state: EditorState): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  for (let lineNo = 1; lineNo <= state.doc.lines; lineNo += 1) {
    const line = state.doc.line(lineNo);
    const m = line.text.match(TASK_RE);
    if (!m) continue;
    const checked = m[2] === "x";
    const boxFrom = line.from + m[1].length;
    const boxTo = boxFrom + 6; // "- [x] "
    if (checked) {
      builder.add(line.from, line.from, Decoration.line({ class: "cm-task-done" }));
    }
    builder.add(boxFrom, boxTo, Decoration.replace({ widget: new TaskBox(checked) }));
  }
  return builder.finish();
}

const taskField = StateField.define<DecorationSet>({
  create: buildTaskDecorations,
  update(deco, tr) {
    return tr.docChanged || tr.selection ? buildTaskDecorations(tr.state) : deco;
  },
  provide: (field) => EditorView.decorations.from(field),
});

/* ---------- pixel stamps: ::cat:: renders as a small drawing ---------- */

const STAMP_PAL = ["#06070a", "#0d0f13", "#171a20", "#2a2e36", "#4a4f59", "#8b9099", "#c9ccd2", "#f2f3f5"];

/** a drawing as an <img>, one pixel to a dot; the sheet says how big a dot is.
 *  Not a canvas: a GPU reset blanks those, and nobody would draw it again */
const drawn = new Map<string[], string>();
function pixels(rows: string[], className: string, pal: string[] = STAMP_PAL): HTMLImageElement {
  let src = drawn.get(rows);
  if (!src) {
    const canvas = document.createElement("canvas");
    canvas.width = rows[0].length;
    canvas.height = rows.length;
    const ctx = canvas.getContext("2d");
    rows.forEach((row, y) =>
      Array.from(row).forEach((ch, x) => {
        if (!ctx || ch === ".") return;
        ctx.fillStyle = pal[Number(ch)] ?? pal[0];
        ctx.fillRect(x, y, 1, 1);
      }),
    );
    src = canvas.toDataURL();
    drawn.set(rows, src);
  }
  const img = document.createElement("img");
  img.className = className;
  img.src = src;
  img.alt = "";
  img.draggable = false;
  img.style.setProperty("--w", String(rows[0].length));
  img.style.setProperty("--h", String(rows.length));
  return img;
}

class StampWidget extends WidgetType {
  constructor(readonly name: string) {
    super();
  }
  eq(other: StampWidget) {
    return other.name === this.name;
  }
  toDOM() {
    const img = pixels(stampRows(this.name) ?? ["."], "cm-stamp");
    img.alt = this.name;
    return img;
  }
  ignoreEvent() {
    return true;
  }
}

const STAMP_RE = /::([\p{L}\p{N}_]+)::/gu;

/** a stamp is a drawing from the moment it is made, the line being written
 *  included: its text is for the file, and showing it taught nobody anything */
function buildStampDecorations(state: EditorState): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  for (let lineNo = 1; lineNo <= state.doc.lines; lineNo += 1) {
    const line = state.doc.line(lineNo);
    for (const m of line.text.matchAll(STAMP_RE)) {
      if (!stampRows(m[1])) continue;
      builder.add(
        line.from + m.index,
        line.from + m.index + m[0].length,
        Decoration.replace({ widget: new StampWidget(m[1]) }),
      );
    }
  }
  return builder.finish();
}

const stampField = StateField.define<DecorationSet>({
  create: buildStampDecorations,
  update(deco, tr) {
    return tr.docChanged ? buildStampDecorations(tr.state) : deco;
  },
  // one press of the delete key takes the whole drawing, and the caret steps over it
  provide: (field) => [
    EditorView.decorations.from(field),
    EditorView.atomicRanges.of((view) => view.state.field(field, false) ?? RangeSet.empty),
  ],
});

/* ---------- what to begin with: gone at the first word ---------- */

class PromptWidget extends WidgetType {
  constructor(readonly text: string) {
    super();
  }
  eq(other: PromptWidget) {
    return other.text === this.text;
  }
  toDOM() {
    const el = document.createElement("span");
    el.className = "cm-placeholder";
    el.textContent = this.text;
    el.setAttribute("aria-hidden", "true");
    return el;
  }
  ignoreEvent() {
    return false;
  }
}

/** a new page is never quite empty, its hour is on it already: CodeMirror's
 *  own placeholder would wait for ever */
const UNTOUCHED = /^(?:#{6} \d{2}:\d{2})?\s*$/;
const promptComp = new Compartment();
const sizeComp = new Compartment();
const prompt = (text: string) => [
  EditorView.contentAttributes.of({ "aria-placeholder": text }),
  EditorView.decorations.compute(["doc"], (state) =>
    state.doc.length < 40 && UNTOUCHED.test(state.doc.toString())
      ? Decoration.set(Decoration.widget({ widget: new PromptWidget(text), side: 1 }).range(state.doc.length))
      : Decoration.none,
  ),
];

/* ---------- the page's photo: above the first line, never in the text ---------- */

export type PagePhoto = {
  /** null = it is there but would not open */
  dots: string | null;
  label: string;
};

class PhotoWidget extends WidgetType {
  constructor(
    readonly photo: PagePhoto,
    readonly open: () => void,
  ) {
    super();
  }
  eq(other: PhotoWidget) {
    return other.photo.dots === this.photo.dots && other.photo.label === this.photo.label;
  }
  toDOM() {
    const box = document.createElement("div");
    box.className = "cm-photo";
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", this.photo.label);
    if (this.photo.dots) {
      const img = document.createElement("img");
      img.src = this.photo.dots;
      img.alt = "";
      img.draggable = false;
      button.append(img);
    } else button.textContent = this.photo.label;
    // looking at a photo is not a wish to type: the keyboard stays as it is
    button.addEventListener("mousedown", (e) => e.preventDefault());
    button.addEventListener("click", this.open);
    box.append(button);
    return box;
  }
  ignoreEvent() {
    return true;
  }
}

const setPhoto = StateEffect.define<DecorationSet>();

const photoField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    for (const e of tr.effects) if (e.is(setPhoto)) return e.value;
    return deco; // always at the very top, whatever happens to the words
  },
  provide: (field) => EditorView.decorations.from(field),
});

/* ---------- live preview: hide markup away from the cursor ---------- */

class BulletDot extends WidgetType {
  toDOM() {
    const el = document.createElement("span");
    el.className = "cm-bullet";
    el.textContent = "•";
    return el;
  }
  eq() {
    return true;
  }
}

function buildMarkHiding(state: EditorState): DecorationSet {
  const cursorLine = state.doc.lineAt(state.selection.main.head).number;
  const ranges: { from: number; to: number; deco: Decoration }[] = [];

  syntaxTree(state).iterate({
    enter: (node) => {
      const name = node.name;
      if (
        name !== "ListMark" &&
        name !== "HeaderMark" &&
        name !== "EmphasisMark" &&
        name !== "QuoteMark"
      )
        return;
      const line = state.doc.lineAt(node.from);
      if (TASK_RE.test(line.text)) return; // task rows are handled by the checkbox field
      const onCursorLine = line.number === cursorLine;

      if (name === "ListMark") {
        const mark = state.doc.sliceString(node.from, node.to);
        if (/^\d+[.)]$/.test(mark)) {
          ranges.push({
            from: node.from,
            to: node.to,
            deco: Decoration.mark({ class: "cm-olmark" }),
          });
        } else if (!onCursorLine) {
          ranges.push({
            from: node.from,
            to: node.to,
            deco: Decoration.replace({ widget: new BulletDot() }),
          });
        }
        return;
      }

      if (name === "QuoteMark") {
        ranges.push({
          from: line.from,
          to: line.from,
          deco: Decoration.line({ class: "cm-quoteline" }),
        });
        if (!onCursorLine) {
          let to = node.to;
          if (state.doc.sliceString(to, to + 1) === " ") to += 1;
          ranges.push({ from: node.from, to, deco: Decoration.replace({}) });
        }
        return;
      }

      if (onCursorLine) return;

      if (name === "HeaderMark") {
        let to = node.to;
        if (state.doc.sliceString(to, to + 1) === " ") to += 1;
        ranges.push({ from: node.from, to, deco: Decoration.replace({}) });
      } else if (name === "EmphasisMark") {
        ranges.push({ from: node.from, to: node.to, deco: Decoration.replace({}) });
      }
    },
  });

  ranges.sort((a, b) => a.from - b.from || a.to - b.to);
  const builder = new RangeSetBuilder<Decoration>();
  for (const r of ranges) builder.add(r.from, r.to, r.deco);
  return builder.finish();
}

const markHideField = StateField.define<DecorationSet>({
  create: buildMarkHiding,
  update(deco, tr) {
    return tr.docChanged || tr.selection ? buildMarkHiding(tr.state) : deco;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const taskClick = EditorView.domEventHandlers({
  pointerdown(event, view) {
    const target = event.target as HTMLElement;
    if (!target.classList.contains("cm-taskbox")) return false;
    // a past day is not ticked off afterwards: it would show, and not be kept
    if (!view.state.facet(EditorView.editable)) return false;
    const pos = view.posAtDOM(target);
    const line = view.state.doc.lineAt(pos);
    const m = line.text.match(TASK_RE);
    if (!m) return false;
    const markPos = line.from + m[1].length + 3;
    const checked = m[2] === "x";
    view.dispatch({
      changes: { from: markPos, to: markPos + 1, insert: checked ? " " : "x" },
    });
    event.preventDefault();
    return true;
  },
});

/** a [[page]] or a #tag is followed with the command key held, as in Obsidian.
 *  A plain tap is for the words: it sets the caret, or marks the sentence */
function follow(re: RegExp, getGo: () => ((name: string) => void) | undefined) {
  return EditorView.domEventHandlers({
    pointerdown(event, view) {
      const go = getGo();
      if (!go || !(event.metaKey || event.ctrlKey)) return false;
      const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
      if (pos === null) return false;
      const line = view.state.doc.lineAt(pos);
      const col = pos - line.from;
      for (const m of line.text.matchAll(re)) {
        const end = m.index + m[0].length;
        if (col < end - m[0].trimStart().length || col > end) continue;
        go(m[1]);
        event.preventDefault();
        return true;
      }
      return false;
    },
  });
}

/** Where a menu may open: what the keyboard and the status bar leave free.
    Measured against the whole page, it would open underneath the keys. */
function visibleSpace(view: EditorView) {
  const root = document.documentElement;
  const vv = window.visualViewport;
  const top = vv?.offsetTop ?? 0;
  const inset = parseFloat(getComputedStyle(root).getPropertyValue("--safe-top")) || 0;
  const seen = {
    top: top + inset,
    left: 0,
    bottom: vv ? top + vv.height : root.clientHeight,
    right: root.clientWidth,
  };
  // a menu belongs to the page it writes on: it opens over the paper, and
  // turns upward where the paper ends
  const leaf = view.dom.closest(".book-page-right");
  if (!leaf) return seen;
  const page = leaf.getBoundingClientRect();
  // it stops where the writing does: further out are the edges of the leaves
  const margin = parseFloat(getComputedStyle(leaf).paddingRight) || 0;
  const paper = { top: page.top, left: page.left, bottom: page.bottom - 4, right: page.right - Math.max(4, margin) };
  // With the keys up the open book has already been laid out in what is left.
  // Its paper is the better answer: asked at the moment of a keystroke, a
  // phone on iOS 27 gave a view that reached under its own keyboard.
  if (root.classList.contains("kb-open")) return paper;
  return { ...paper, top: Math.max(seen.top, paper.top), bottom: Math.min(seen.bottom, paper.bottom) };
}

/* ---------- the tray of stamps, and templates ---------- */

/** the tray was asked for by its button. "/" and "::" open it on what was
 *  typed; asked for by hand there is nothing typed, and nothing left behind
 *  on the page when it is closed again */
const ask = StateEffect.define<true>();
const askedFor = StateField.define<boolean>({
  create: () => false,
  update: (was, tr) => tr.effects.some((e) => e.is(ask)) || (was && !tr.docChanged && !tr.selection),
});
function openStamps(view: EditorView) {
  view.focus();
  view.dispatch({ effects: [ask.of(true), EditorView.scrollIntoView(view.state.selection.main.head, { yMargin: 28 })] });
  startCompletion(view);
}

/** an entry of the tray with the drawing that stands for it */
type Drawn = Completion & { px?: string[] };

/** a slash is a key only at the head of a word: 1/2 and and/or are writing */
const slashBefore = (context: CompletionContext, re: RegExp) => {
  const match = context.matchBefore(re);
  const before = match && context.state.doc.sliceString(Math.max(0, match.from - 1), match.from);
  return match && /^\s?$/.test(before!) ? match : null;
};

/** the vault's own Templates folder: a slash and the first letters of a name */
function templateSource(
  getLang: () => "en" | "zh",
  getTemplates: () => { name: string; content: string }[],
) {
  return (context: CompletionContext) => {
    const templates = getTemplates();
    if (!templates.length || context.view?.composing) return null;
    const match = slashBefore(context, /\/[\p{L}\p{N}_][\p{L}\p{N}_ -]*$/u);
    if (!match) return null;
    const options: Completion[] = templates.map((tpl) => ({
      label: `/${tpl.name}`,
      detail: getLang() === "zh" ? "自訂模板" : "your template",
      apply: (view: EditorView, _completion: Completion, from: number, to: number) => {
        view.dispatch({
          changes: { from, to, insert: tpl.content },
          selection: { anchor: from + tpl.content.length },
        });
      },
    }));
    return { from: match.from, options, validFor: /^\/[\p{L}\p{N}_ -]*$/u };
  };
}

/* ---------- ::stamp:: picker ---------- */

function stampSource(lang: () => "en" | "zh" | undefined, stamped: () => void) {
  return (context: CompletionContext) => {
    // never poke at a composition in progress — the IME owns the keys
    if (context.view?.composing) return null;
    // fullwidth colons count: a Chinese IME types :: without switching
    const match = context.matchBefore(/[:\uff1a]{2}[\p{L}\p{N}_]*$/u);
    const typed = match ?? slashBefore(context, /\/$/);
    if (!typed && !context.state.field(askedFor)) return null;
    // the colons that close a name typed by hand do not open another
    const line = context.state.doc.lineAt(context.pos);
    const name = match && line.text.slice(0, match.from - line.from).match(/::([\p{L}\p{N}_]+)$/u);
    if (name && stampRows(name[1])) return null;
    const menu = stampMenu(lang() === "zh" ? "zh" : "en");
    const options: Drawn[] = menu.map(({ insert, id }, i) => ({
      label: `::${insert}::`,
      displayLabel: insert,
      px: stampRows(id)!,
      boost: 99 - i, // the order they were laid out in, not the alphabet's
      apply: (view: EditorView, _c: Completion, from: number, to: number) => {
        const text = `::${insert}:: `;
        view.dispatch({
          changes: { from, to, insert: text },
          selection: { anchor: from + text.length },
        });
        stamped();
      },
    }));
    return match
      ? { from: match.from, options, validFor: /^[:\uff1a]{2}[\p{L}\p{N}_]*$/u }
      : { from: typed ? typed.from : context.pos, options, filter: false };
  };
}

/** the stamps lie in rows and columns, so the arrows go by both */
const inStamps = (state: EditorState) =>
  completionStatus(state) === "active" && Boolean(currentCompletions(state)[0]?.label.startsWith("::"));
const stampStep = (forward: boolean, byRow: boolean) => (view: EditorView) => {
  if (!inStamps(view.state)) return false;
  const list = document.querySelector(".cm-stamps ul");
  const across = byRow && list ? getComputedStyle(list).gridTemplateColumns.split(" ").length : 1;
  for (let i = 0; i < across; i += 1) moveCompletionSelection(forward)(view);
  return true;
};
const stampKeys = Prec.highest(
  keymap.of([
    { key: "ArrowRight", run: stampStep(true, false) },
    { key: "ArrowLeft", run: stampStep(false, false) },
    { key: "ArrowDown", run: stampStep(true, true) },
    { key: "ArrowUp", run: stampStep(false, true) },
  ]),
);

/* ---------- [[wikilink]] autocomplete ---------- */

function wikiSource(getPages: () => string[]) {
  return (context: CompletionContext) => {
    const match = context.matchBefore(/\[\[[^\]]*$/);
    if (!match) return null;
    const options: Completion[] = getPages().map((file) => {
      const name = file.replace(/\.md$/, "");
      return {
        label: name,
        apply: (view: EditorView, _c: Completion, from: number, to: number) => {
          const text = `${name}]]`;
          view.dispatch({
            changes: { from, to, insert: text },
            selection: { anchor: from + text.length },
          });
        },
      };
    });
    return { from: match.from + 2, options, validFor: /^[^\]]*$/ };
  };
}

/* ---------- inline formatting (Cmd+B / Cmd+I) ---------- */

function wrapInline(view: EditorView, marker: string): boolean {
  const { from, to } = view.state.selection.main;
  const selected = view.state.doc.sliceString(from, to);
  const n = marker.length;
  const before = view.state.doc.sliceString(Math.max(0, from - n), from);
  const after = view.state.doc.sliceString(to, to + n);
  if (before === marker && after === marker) {
    view.dispatch({
      changes: [
        { from: from - n, to: from, insert: "" },
        { from: to, to: to + n, insert: "" },
      ],
      selection: { anchor: from - n, head: to - n },
    });
    return true;
  }
  view.dispatch({
    changes: { from, to, insert: `${marker}${selected}${marker}` },
    selection: selected
      ? { anchor: from + n, head: to + n }
      : { anchor: from + n },
  });
  return true;
}

const inlineKeys = keymap.of([
  { key: "Mod-b", run: (view) => wrapInline(view, "**") },
  { key: "Mod-i", run: (view) => wrapInline(view, "*") },
]);

/* ---------- toolbar line-prefix cycles ---------- */

const PREFIX_RE = /^(\s*)(- \[[ x]\] |- |\d+\. |#{1,3} )?/;

/**
 * list: none → "- " → "1. " → none （點三下循環，最後一下取消）
 * heading: none → "## " → "### " → none
 * todo: on/off
 */
function toggleLines(view: EditorView, kind: "list" | "todo" | "heading") {
  const { state } = view;
  const fromLine = state.doc.lineAt(state.selection.main.from).number;
  const toLine = state.doc.lineAt(state.selection.main.to).number;
  const firstPrefix =
    state.doc.line(fromLine).text.match(PREFIX_RE)?.[2] ?? "";

  let mode: "bullet" | "ordered" | "todo" | "heading" | "none";
  if (kind === "list") {
    if (firstPrefix === "- ") mode = "ordered";
    else if (/^\d+\. $/.test(firstPrefix)) mode = "none";
    else mode = "bullet";
  } else if (kind === "heading") {
    mode = /^#+ $/.test(firstPrefix) ? "none" : "heading";
  } else {
    const isTodo = firstPrefix === "- [ ] " || firstPrefix === "- [x] ";
    mode = isTodo ? "none" : "todo";
  }

  const changes: { from: number; to: number; insert: string }[] = [];
  let index = 1;
  for (let n = fromLine; n <= toLine; n += 1) {
    const line = state.doc.line(n);
    const m = line.text.match(PREFIX_RE)!;
    const indent = m[1];
    const target =
      mode === "none"
        ? ""
        : mode === "bullet"
          ? "- "
          : mode === "ordered"
            ? `${index}. `
            : mode === "todo"
              ? "- [ ] "
              : "## ";
    index += 1;
    changes.push({
      from: line.from,
      to: line.from + m[0].length,
      insert: indent + target,
    });
  }
  // the caret goes behind the mark it has just been given, or the first word
  // typed on an empty line would land in front of it
  const set = state.changes(changes);
  view.dispatch({ changes: set, selection: state.selection.map(set, 1) });
  view.focus();
}

/* ---------- react wrapper ---------- */

const editableComp = new Compartment();

export function MarkdownEditor({
  value,
  docVersion,
  readOnly = false,
  placeholder,
  pages = [],
  onChange,
  onBlur,
  onMark,
  onStamp,
  onReady,
  onOpenPage,
  lang,
  templates,
  size,
  onOpenTag,
  photo,
  onOpenPhoto,
}: {
  value: string;
  /** bumps when a document is ADOPTED (open, conflict resolve, restore).
   *  With it, external content is accepted only on version change — so a
   *  round-tripping value prop can never interrupt typing or an IME
   *  composition. Without it, falls back to value comparison. */
  docVersion?: number;
  /** sealed pages show their words but take no new ones */
  readOnly?: boolean;
  placeholder: string;
  /** vault page names for [[wikilink]] autocomplete */
  pages?: string[];
  /** UI language for command descriptions */
  lang?: "en" | "zh";
  /** vault templates, called up by a slash and their name */
  templates?: { name: string; content: string }[];
  /** how large the writing is set; the sheet does the work, the caret has to be told */
  size?: string;
  /** a #tag was followed */
  onOpenTag?: (tag: string) => void;
  /** the photo lying on top of the page, if it has one */
  photo?: PagePhoto | null;
  onOpenPhoto?: () => void;
  /** open another vault page (wikilink followed) */
  onOpenPage?: (name: string) => void;
  onChange: (next: string) => void;
  onBlur: () => void;
  /** what is marked now: a whole sentence by a tap, some words, or nothing */
  onMark?: (kind: "sentence" | "words" | null) => void;
  /** a stamp from the tray has come down on the page */
  onStamp?: () => void;
  onReady: (api: EditorApi) => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const pagesRef = useRef(pages);
  const openPageRef = useRef(onOpenPage);
  const langRef = useRef(lang ?? "en");
  const templatesRef = useRef(templates ?? []);
  const openTagRef = useRef(onOpenTag);
  const openPhotoRef = useRef(onOpenPhoto);
  const callbacksRef = useRef({ onChange, onBlur, onReady, onMark, onStamp });

  useEffect(() => {
    pagesRef.current = pages;
    openPageRef.current = onOpenPage;
    langRef.current = lang ?? "en";
    templatesRef.current = templates ?? [];
    openTagRef.current = onOpenTag;
    openPhotoRef.current = onOpenPhoto;
    callbacksRef.current = { onChange, onBlur, onReady, onMark, onStamp };
  }, [pages, onChange, onBlur, onReady, onMark, onStamp, onOpenPage, lang, templates, onOpenTag, onOpenPhoto]);

  useEffect(() => {
    if (!hostRef.current) return;

    /** what the last taps marked. Kept here because the browser drops its own
        selection on the way to every tap */
    let mark: { from: number; to: number; whole: boolean } | null = null;

    const view = new EditorView({
      parent: hostRef.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          history(),
          drawSelection(),
          EditorView.lineWrapping,
          markdown({
            base: markdownLanguage,
            addKeymap: false,
            // setext headings are the archaic underline kind — with them
            // gone, "-" or "---" under a line never inflates it
            extensions: [{ remove: ["SetextHeading"] }],
          }),
          syntaxHighlighting(noteHighlight),
          photoField,
          taskField,
          stampField,
          markHideField,
          taskClick,
          follow(/\[\[([^\]]+)\]\]/g, () => openPageRef.current),
          follow(/(?:^|\s)#([\p{L}\p{N}_/-]+)/gu, () => openTagRef.current),
          // The book plate clips its own contents, so the command menu is
          // hung on the body instead — otherwise it opens inside the page
          // and half of it is simply not there. Fixed, not absolute: the
          // notebook is inside a translated container, and absolute
          // coordinates measured against the viewport land thousands of
          // pixels away once an ancestor transform is in play.
          tooltips({ parent: document.body, position: "fixed", tooltipSpace: visibleSpace }),
          stampKeys, // before the menu's own keys, or they are never asked
          autocompletion({
            override: [
              templateSource(
                () => langRef.current,
                () => templatesRef.current,
              ),
              wikiSource(() => pagesRef.current),
              stampSource(
                () => langRef.current,
                () => callbacksRef.current.onStamp?.(),
              ),
            ],
            icons: false,
            defaultKeymap: true,
            tooltipClass: (state) => (inStamps(state) ? "cm-stamps" : ""),
            addToOptions: [
              {
                render: (completion: Drawn) =>
                  completion.px ? pixels(completion.px, "cm-option-px") : null,
                position: 10,
              },
            ],
          }),
          askedFor,
          sizeComp.of([]),
          promptComp.of(prompt(placeholder)),
          editableComp.of(EditorView.editable.of(!readOnly)),
          inlineKeys,
          // Escape puts the menu away and is heard by nobody else, or the
          // whole book would shut with it
          Prec.highest(keymap.of([{ key: "Escape", run: closeCompletion, stopPropagation: true }])),
          keymap.of([...markdownKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.updateListener.of((update) => {
            if (
              update.docChanged &&
              !update.transactions.some((tr) => tr.annotation(External))
            ) {
              callbacksRef.current.onChange(update.state.doc.toString());
            }
            if (update.docChanged) mark = null;
            if (update.selectionSet || update.docChanged) {
              const { from, to, empty } = update.state.selection.main;
              const own = mark && mark.from === from && mark.to === to;
              // drawn over or held down on: the reader's own choice from here
              if (!empty && !own) mark = null;
              callbacksRef.current.onMark?.(empty ? null : own && mark?.whole ? "sentence" : "words");
            }
            if (update.focusChanged && !update.view.hasFocus) {
              callbacksRef.current.onBlur();
            }
          }),
        ],
      }),
    });
    viewRef.current = view;

    callbacksRef.current.onReady({
      toggle: (kind) => toggleLines(view, kind),
      getSelection: () => {
        const { from, to } = view.state.selection.main;
        return view.state.sliceDoc(from, to);
      },
      pick: (x, y, word) => {
        const hit = view.posAndSideAtCoords({ x, y }, false);
        // the paper below the last line answers with that line: the finger
        // has to be on the row itself, or as near as a finger gets
        const row = view.coordsAtPos(hit.pos, hit.assoc);
        const on = row && y > row.top - 8 && y < row.bottom + 8;
        // and it is on a letter, not between two: the one on that side
        // (an empty row has none, and must not lend out the row below)
        const line = view.state.doc.lineAt(hit.pos);
        const at = Math.min(line.to, hit.pos + (hit.assoc > 0 ? 1 : 0));
        const text = view.state.doc.toString();
        const whole = on && line.text.trim() ? sentenceUnder(text, at) : null;
        const found = whole && markUnder(text, at, word ? whole : mark);
        mark = found && { ...found, whole: found.from === whole?.from && found.to === whole.to };
        view.dispatch({ selection: found ? { anchor: found.from, head: found.to } : { anchor: 0 } });
        return Boolean(found);
      },
      unpick: () => {
        mark = null;
        view.dispatch({ selection: { anchor: view.state.selection.main.head } });
      },
      sentence: () => sentenceAt(view.state.doc.toString(), view.state.selection.main.head),
      focus: () => view.focus(),
      cursorToEnd: () => {
        const end = view.state.doc.length;
        // on a long page the end is below the paper's edge: bring it up
        view.dispatch({ selection: { anchor: end }, effects: EditorView.scrollIntoView(end, { yMargin: 28 }) });
        view.focus();
      },
      stamps: () => openStamps(view),
      insert: (text: string) => {
        const { from, to } = view.state.selection.main;
        view.dispatch({
          changes: { from, to, insert: text },
          selection: { anchor: from + text.length },
          scrollIntoView: true,
        });
        view.focus();
      },
    });

    // the keyboard has just taken half the page: once the book has fitted
    // itself to the rest, bring the line being written back into view
    const vv = window.visualViewport;
    let frame = 0;
    const keepCaret = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        if (!view.hasFocus) return;
        view.dispatch({
          effects: EditorView.scrollIntoView(view.state.selection.main.head, { yMargin: 28 }),
        });
      });
    };
    vv?.addEventListener("resize", keepCaret);

    return () => {
      vv?.removeEventListener("resize", keepCaret);
      window.cancelAnimationFrame(frame);
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* External value changes (opening another note) replace the doc.
     Gated on docVersion: ordinary typing round-trips the value prop but
     never bumps the version, so the editor stays the source of truth
     between adoptions. A mid-composition adoption waits for the IME. */
  const lastVersionRef = useRef<number | null>(null);
  const pendingAdoptRef = useRef<string | null>(null);
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (docVersion !== undefined) {
      if (docVersion === lastVersionRef.current) return; // typing, not adoption
      lastVersionRef.current = docVersion;
    }
    const apply = (v: EditorView, next: string) => {
      const current = v.state.doc.toString();
      if (current === next) return;
      v.dispatch({
        changes: { from: 0, to: current.length, insert: next },
        selection: { anchor: next.length },
        annotations: External.of(true),
      });
    };
    if (view.composing) {
      pendingAdoptRef.current = value;
      const wait = () => {
        const v = viewRef.current;
        if (!v) return;
        if (v.composing) {
          window.setTimeout(wait, 80);
          return;
        }
        const parked = pendingAdoptRef.current;
        pendingAdoptRef.current = null;
        if (parked !== null) apply(v, parked);
      };
      window.setTimeout(wait, 80);
      return;
    }
    apply(view, value);
  }, [value, docVersion]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const apply = () => {
      const v = viewRef.current;
      if (!v) return;
      if (v.composing) {
        window.setTimeout(apply, 120); // an IME mid-word is never interrupted
        return;
      }
      v.dispatch({ effects: editableComp.reconfigure(EditorView.editable.of(!readOnly)) });
    };
    apply();
  }, [readOnly]);

  useEffect(() => {
    viewRef.current?.dispatch({ effects: promptComp.reconfigure(prompt(placeholder)) });
  }, [placeholder]);

  // the paper is as tall as before, so nothing else says its lines are not:
  // without this the caret stays where the old size had it
  useEffect(() => {
    viewRef.current?.dispatch({ effects: sizeComp.reconfigure(EditorView.theme({})) });
  }, [size]);

  const dots = photo?.dots;
  const label = photo?.label;
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const put = () => {
      const v = viewRef.current;
      if (!v || v !== view) return;
      if (v.composing) {
        timer = window.setTimeout(put, 120);
        return;
      }
      const deco =
        label === undefined
          ? Decoration.none
          : Decoration.set([
              Decoration.widget({
                widget: new PhotoWidget({ dots: dots ?? null, label }, () => openPhotoRef.current?.()),
                side: -1,
                block: true,
              }).range(0),
            ]);
      if (deco === Decoration.none && v.state.field(photoField) === Decoration.none) return;
      // somebody already writing keeps their line in view; anybody else sees the photo
      const writing = v.hasFocus;
      v.dispatch({
        effects: writing
          ? [
              setPhoto.of(deco),
              EditorView.scrollIntoView(v.state.selection.main.head, { yMargin: 28 }),
            ]
          : setPhoto.of(deco),
      });
      if (!writing) v.scrollDOM.scrollTop = 0;
    };
    let timer = window.setTimeout(put, 0);
    return () => window.clearTimeout(timer);
  }, [dots, label]);

  return <div className="note-cm" ref={hostRef} />;
}
