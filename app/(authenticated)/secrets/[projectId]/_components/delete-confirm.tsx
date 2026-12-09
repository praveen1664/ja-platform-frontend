"use client";

import React, { useState } from "react";

export interface DeleteConfirmProps {
  name: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteConfirm({ name, onConfirm, onCancel }: DeleteConfirmProps): React.JSX.Element {
  const [inputValue, setInputValue] = useState("");
  const isMatch = inputValue === name;

  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-6">
      <h2 className="mb-2 text-lg font-semibold text-red-800">Confirm Deletion</h2>
      <p className="mb-4 text-sm text-gray-700">
        This action cannot be undone. To confirm, type{" "}
        <span className="font-mono font-semibold text-red-700">{name}</span> below.
      </p>

      <input
        type="text"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        placeholder={`Type "${name}" to confirm`}
        className="mb-4 w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-300"
        aria-label="Confirm name"
      />

      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-400"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={!isMatch}
          className="rounded bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Delete
        </button>
      </div>
    </div>
  );
}
