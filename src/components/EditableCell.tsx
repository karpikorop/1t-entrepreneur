"use client";

import { TextInput, Tooltip, UnstyledButton } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import classes from "./EditableCell.module.css";

interface EditableCellProps {
  /** The text that the input starts with. */
  value: string;
  /** What the cell shows when nobody edits it. */
  children: ReactNode;
  label: string;
  align?: "left" | "right";
  /** Saves the typed text. Returns an error text, or `null` when the text is saved. */
  onSave: (value: string) => Promise<string | null>;
}

/**
 * A table cell with one line of text. A click selects it, a double click or Enter turns it into an input.
 * Enter or leaving the input saves the text, Escape brings the old text back.
 * Text that does not fit fades out and shows in a tooltip.
 */
export function EditableCell({ value, children, label, align = "left", onSave }: EditableCellProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const textRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const element = textRef.current;
    if (!element) return;

    const observer = new ResizeObserver(() => setTruncated(element.scrollWidth > element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, [value]);

  const start = () => {
    setDraft(value);
    setFailed(false);
    setEditing(true);
  };

  /** Closes the input. After a key press the cell stays selected, so the keyboard can go on from it. */
  const stop = (keepSelected: boolean) => {
    setEditing(false);
    if (keepSelected) requestAnimationFrame(() => textRef.current?.focus());
  };

  const commit = async (keepSelected: boolean) => {
    if (saving) return;

    if (draft.trim() === value) {
      stop(keepSelected);
      return;
    }

    setSaving(true);
    const error = await onSave(draft);
    setSaving(false);

    if (error) {
      setFailed(true);
      notifications.show({ color: "red", message: error });
      return;
    }

    stop(keepSelected);
  };

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") void commit(true);
    if (event.key === "Escape") stop(true);
  };

  const onCellKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Enter" || event.key === "F2") {
      event.preventDefault();
      start();
    }
  };

  return (
    <div className={classes.root}>
      <Tooltip label={children} disabled={!truncated || editing} openDelay={300} multiline maw={420}>
        <UnstyledButton
          ref={textRef}
          className={classes.text}
          ta={align}
          aria-label={label}
          data-truncated={truncated || undefined}
          data-hidden={editing || undefined}
          onDoubleClick={start}
          onKeyDown={onCellKeyDown}
        >
          {children}
        </UnstyledButton>
      </Tooltip>

      {editing && (
        <TextInput
          className={classes.input}
          size="xs"
          autoFocus
          aria-label={label}
          value={draft}
          readOnly={saving}
          error={failed}
          styles={{ input: { textAlign: align } }}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={() => void commit(false)}
          onKeyDown={onInputKeyDown}
        />
      )}
    </div>
  );
}
