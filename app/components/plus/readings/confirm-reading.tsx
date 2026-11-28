"use client";

import { useT } from "@/lib/plus/i18n";
import { parseStamp } from "@/lib/plus/health";
import { fmtShortDay } from "@/lib/plus/format";
import { useMetrics } from "@/lib/plus/client/data";
import { readingJump, type CheckableType, type ReadingJump } from "@/lib/plus/reading-check";
import { ActionButton, Modal } from "../ui/vita";

/** A2: returns a checker. `jump(type, value)` is the earlier reading to quote when the new value looks off, else null. */
export function useReadingJump() {
  const { metrics } = useMetrics();
  return (type: CheckableType, value: number): ReadingJump | null =>
    readingJump(
      type,
      value,
      metrics.map((m) => ({ type: m.type, systolic: m.systolic, diastolic: m.diastolic, latest_value: m.latest_value, at: parseStamp(m.last_updated) })),
      new Date(),
    );
}

/** "Is this right? Last time: 78 kg on Wed 25 Nov" with Edit (back to the keypad) and Save anyway (needs_check). */
export function ConfirmReadingSheet({ jump, onEdit, onSaveAnyway }: { jump: ReadingJump | null; onEdit: () => void; onSaveAnyway: () => void }) {
  const t = useT();
  return (
    <Modal
      open={jump !== null}
      compact
      title={t("check_the_numbers")}
      onClose={onEdit}
      actions={
        <>
          <ActionButton small tone="white" label={t("reading_check_edit")} onClick={onEdit} icon={<span />} />
          <ActionButton small tone="teal" label={t("reading_check_save_anyway")} onClick={onSaveAnyway} />
        </>
      }
    >
      {jump ? (
        <p data-testid="reading-check" style={{ margin: 0, fontSize: 16, lineHeight: 1.45, color: "var(--vc-ink)" }}>
          {t("reading_check_text", { value: jump.lastText, date: fmtShortDay(jump.lastAt) })}
        </p>
      ) : null}
    </Modal>
  );
}
