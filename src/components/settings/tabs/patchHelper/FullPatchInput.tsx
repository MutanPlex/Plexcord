/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2025 Vendicated and contributors
 * Copyright (c) 2025 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { patchHelper, t } from "@api/i18n";
import { Paragraph } from "@components/Paragraph";
import { Patch } from "@utils/types";
import { TextArea, useEffect, useRef, useState } from "@webpack/common";

interface FullPatchInputProps {
    onPatch(patch: Pick<Patch, "find" | "replacement"> | undefined): void;
}

export function FullPatchInput({ onPatch }: FullPatchInputProps) {
    const [patch, setPatch] = useState<string>("");
    const [error, setError] = useState<string>("");

    const textAreaRef = useRef<HTMLTextAreaElement>(null);
    const hasEdits = useRef(false);

    function update() {
        if (!hasEdits.current) {
            return;
        }
        hasEdits.current = false;

        if (patch.trim() === "") {
            setError("");
            onPatch(undefined);
            return;
        }

        try {
            const { find, replacement } = (0, eval)(`([${patch}][0])`) as Patch;
            if (!find || (typeof find !== "string" && !(find instanceof RegExp))) {
                throw new Error(t(patchHelper.error.invalidFind));
            }

            const replacements = Array.isArray(replacement) ? replacement : [replacement];
            if (!replacement || replacements.length === 0) {
                throw new Error(t(patchHelper.error.noReplacements));
            }

            for (const [index, entry] of replacements.entries()) {
                if (!entry?.match || (typeof entry.match !== "string" && !(entry.match instanceof RegExp))) {
                    throw new Error(t(patchHelper.error.replacementInvalidMatch, { index: index + 1 }));
                }
                if (typeof entry.replace !== "string" && typeof entry.replace !== "function") {
                    throw new Error(t(patchHelper.error.replacementInvalidReplace, { index: index + 1 }));
                }
            }

            onPatch({ find, replacement });
            setError("");
        } catch (e) {
            setError((e as Error).message);
            onPatch(undefined);
        }
    }

    useEffect(() => {
        const { current: textArea } = textAreaRef;
        if (textArea) {
            textArea.style.height = "auto";
            textArea.style.height = `${Math.min(textArea.scrollHeight, 224)}px`;
        }
    }, [patch]);

    return (
        <>
            <Paragraph>{t(patchHelper.fullPatch.description)}</Paragraph>
            <TextArea
                aria-label={t(patchHelper.fullPatch.label)}
                rows={4}
                inputRef={textAreaRef}
                value={patch}
                onChange={value => {
                    hasEdits.current = true;
                    setPatch(value);
                }}
                onBlur={update}
            />
            {error !== "" && <Paragraph style={{ color: "var(--text-feedback-critical)" }}>{error}</Paragraph>}
        </>
    );
}
