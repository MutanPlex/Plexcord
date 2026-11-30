/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2025 Vendicated and contributors
 * Copyright (c) 2025 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { patchHelper, t } from "@api/i18n";
import { Flex } from "@components/Flex";
import { FormSwitch } from "@components/FormSwitch";
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { ReplaceFn } from "@utils/types";
import { Parser, TextInput } from "@webpack/common";

const RegexGuide = {
    "\\i": patchHelper.cheatSheet.identifiers,
    "$$": patchHelper.cheatSheet.dollar,
    "$&": patchHelper.cheatSheet.entireMatch,
    "$`\u200b": patchHelper.cheatSheet.beforeMatch,
    "$'": patchHelper.cheatSheet.afterMatch,
    "$n": patchHelper.cheatSheet.nthGroup,
    "$self": patchHelper.cheatSheet.pluginInstance,
} as const;

export const isReplacementMethod = (source: string) => /^replace\s*\(/.test(source);

export interface ReplacementDraft {
    value: string | ReplaceFn;
    isFunction: boolean;
    error?: string;
}

interface ReplacementInputProps {
    draft: ReplacementDraft;
    onChange(draft: ReplacementDraft): void;
}

export function ReplacementInput({ draft, onChange }: ReplacementInputProps) {
    const { value, isFunction, error } = draft;

    function edit(text: string, asFunction: boolean) {
        if (!asFunction) {
            onChange({ value: text, isFunction: false });
            return;
        }

        try {
            const expression = isReplacementMethod(text.trimStart()) ? `({${text}}).replace` : `(${text})`;
            const replacement = (0, eval)(expression);
            if (typeof replacement !== "function") {
                throw new Error(t(patchHelper.error.replacementMustFunction));
            }
            onChange({ value: replacement, isFunction: true });
        } catch (error) {
            onChange({
                value: text,
                isFunction: true,
                error: error instanceof Error ? error.message : String(error)
            });
        }
    }

    return (
        <Flex flexDirection="column" gap={8}>
            <Heading>{t(patchHelper.replacement)}</Heading>
            <TextInput
                aria-label={t(patchHelper.replacement)}
                value={value.toString()}
                onChange={text => edit(text, isFunction)}
                error={error}
            />
            <FormSwitch
                value={isFunction}
                onChange={enabled => edit(value.toString(), enabled)}
                title={t(patchHelper.replacementEval.label)}
                description={t(patchHelper.replacementEval.description)}
                hideBorder
            />
            {!isFunction && (
                <details className="pc-patch-helper-disclosure">
                    <summary>{t(patchHelper.cheatSheet.title)}</summary>
                    <Flex flexDirection="column" gap={4}>
                        {Object.entries(RegexGuide).map(([placeholder, desc]) => (
                            <Paragraph key={placeholder}>
                                {Parser.parse("`" + placeholder + "`")}: {t(desc)}
                            </Paragraph>
                        ))}
                    </Flex>
                </details>
            )}
        </Flex>
    );
}
