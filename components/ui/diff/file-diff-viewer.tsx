"use client";

import CodeMirror from "@uiw/react-codemirror";
import { yaml } from "@codemirror/lang-yaml";
import { unifiedMergeView } from "@codemirror/merge";
import { EditorView } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { useMemo } from "react";

interface FileDiffViewerProps {
  /** Original file content (before changes) */
  originalContent: string;
  /** Modified file content (after changes) */
  modifiedContent: string;
  /** Maximum height of the diff viewer */
  maxHeight?: string;
}

export function FileDiffViewer({
  originalContent,
  modifiedContent,
  maxHeight = "400px",
}: FileDiffViewerProps) {
  const extensions = useMemo(
    () => [
      yaml(),
      unifiedMergeView({
        original: originalContent,
        highlightChanges: true,
        gutter: true,
        syntaxHighlightDeletions: true,
        mergeControls: false,
        collapseUnchanged: { margin: 3, minSize: 4 },
      }),
      EditorView.editable.of(false),
      EditorState.readOnly.of(true),
    ],
    [originalContent]
  );

  return (
    <div
      className="overflow-auto rounded border border-gray-200"
      style={{ maxHeight }}
    >
      <CodeMirror
        value={modifiedContent}
        extensions={extensions}
        basicSetup={{
          lineNumbers: true,
          highlightActiveLineGutter: false,
          highlightActiveLine: false,
          foldGutter: true,
        }}
      />
    </div>
  );
}
