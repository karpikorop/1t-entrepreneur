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
 * A table cell with one line of text that becomes an input on click or on focus.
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

  const commit = async () => {
    if (saving) return;

    if (draft.trim() === value) {
      setEditing(false);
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

    setEditing(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") void commit();
    if (event.key === "Escape") setEditing(false);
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
          onFocus={start}
          onClick={start}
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
          onBlur={() => void commit()}
          onKeyDown={onKeyDown}
        />
      )}
    </div>
  );
}
