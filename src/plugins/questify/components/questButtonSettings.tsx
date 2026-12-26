/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2026 Vendicated and contributors
 * Copyright (c) 2026 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { plugin, t } from "@api/i18n";
import { getQuestifySettings, useQuestifySettings } from "@plugins/questify/settings/access";
import { type QuestButtonAction, type QuestButtonDisplayMode, type QuestButtonIndicatorMode } from "@plugins/questify/settings/def";
import { startAutoFetchingQuests } from "@plugins/questify/settings/fetching";
import { canShowBadge, canShowButton, canShowPill } from "@plugins/questify/utils/ui";
import type { JSX } from "react";

import { enabledOnStartup } from "..";
import { DummyQuestButton } from "./questButton";
import { type ManaSelectOption, SettingsCard, SettingsColorPicker, SettingsDescription, SettingsHeader, SettingsRow, SettingsRowItem, SettingsSelect, SettingsSubheader } from "./shared";

function getQuestButtonDisplayOptions() {
    return [
        { label: t(plugin.questify.settings.questButton.display.always), value: "always" },
        { label: t(plugin.questify.settings.questButton.display.unclaimed), value: "unclaimed" },
        { label: t(plugin.questify.settings.questButton.display.never), value: "never" },
    ] as const satisfies readonly { label: string; value: QuestButtonDisplayMode; }[];
}

function getQuestButtonIndicatorOptions() {
    return [
        { label: t(plugin.questify.settings.questButton.indicator.pill), value: "pill" },
        { label: t(plugin.questify.settings.questButton.indicator.badge), value: "badge" },
        { label: t(plugin.questify.settings.questButton.indicator.both), value: "both" },
        { label: t(plugin.questify.settings.questButton.indicator.none), value: "none" },
    ] as const satisfies readonly { label: string; value: QuestButtonIndicatorMode; }[];
}

function getQuestButtonClickOptions() {
    return [
        { label: t(plugin.questify.settings.questButton.action.openQuests), value: "open-quests" },
        { label: t(plugin.questify.settings.questButton.action.contextMenu), value: "context-menu" },
        { label: t(plugin.questify.settings.questButton.action.pluginSettings), value: "plugin-settings" },
        { label: t(plugin.questify.settings.questButton.action.nothing), value: "nothing" },
    ] as const satisfies readonly { label: string; value: QuestButtonAction; }[];
}

function toManaOptions<T extends string | number>(options: readonly { label: string; value: T; }[]): ManaSelectOption[] {
    return options.map(({ label, value }) => ({
        id: String(value),
        label,
        value: String(value),
    }));
}

export function QuestButtonSetting(): JSX.Element {
    const questButton = useQuestifySettings([
        "disableQuestsEverything",
        "questButtonDisplay",
        "questButtonIndicator",
        "questButtonBadgeCount",
        "questButtonBadgeColor",
        "questButtonLeftClickAction",
        "questButtonMiddleClickAction",
        "questButtonRightClickAction",
    ]);

    const disabled = questButton.disableQuestsEverything;

    const questButtonDisplayManaOptions = toManaOptions(getQuestButtonDisplayOptions());
    const questButtonIndicatorManaOptions = toManaOptions(getQuestButtonIndicatorOptions());
    const questButtonClickManaOptions = toManaOptions(getQuestButtonClickOptions());

    function updateQuestButtonDisplay(value: string | string[] | null) {
        if (typeof value !== "string") return;

        getQuestifySettings().questButtonDisplay = value as QuestButtonDisplayMode;
        startAutoFetchingQuests(true);
    }

    function updateQuestButtonIndicator(value: string | string[] | null) {
        if (typeof value !== "string") return;

        getQuestifySettings().questButtonIndicator = value as QuestButtonIndicatorMode;
        startAutoFetchingQuests(true);
    }

    function updateQuestButtonAction(key: "questButtonLeftClickAction" | "questButtonMiddleClickAction" | "questButtonRightClickAction", value: string | string[] | null) {
        if (typeof value !== "string") return;

        getQuestifySettings()[key] = value as QuestButtonAction;
    }

    function updateBadgeColor(value: number | null) {
        getQuestifySettings().questButtonBadgeColor = value;
    }

    return (
        <SettingsCard>
            <SettingsRow>
                <SettingsRowItem>
                    <SettingsHeader>{t(plugin.questify.settings.questButton.title)}</SettingsHeader>
                    <SettingsDescription>{t(plugin.questify.settings.questButton.description)}</SettingsDescription>
                </SettingsRowItem>
                {enabledOnStartup && <SettingsRowItem width="content">
                    <DummyQuestButton
                        badgeColor={questButton.questButtonBadgeColor}
                        leftClickAction={questButton.questButtonLeftClickAction}
                        middleClickAction={questButton.questButtonMiddleClickAction}
                        rightClickAction={questButton.questButtonRightClickAction}
                        showBadge={canShowBadge(questButton.questButtonIndicator)}
                        showPill={canShowPill(questButton.questButtonIndicator)}
                        visible={canShowButton(questButton.questButtonDisplay)}
                    />
                </SettingsRowItem>}
            </SettingsRow>
            <SettingsSubheader className="no-top-margin">{t(plugin.questify.settings.questButton.behavior)}</SettingsSubheader>
            <SettingsRow>
                <SettingsRowItem>
                    <SettingsSelect
                        label={t(plugin.questify.settings.questButton.leftClick)}
                        options={questButtonClickManaOptions}
                        value={questButton.questButtonLeftClickAction}
                        selectionMode="single"
                        disabled={disabled}
                        fullWidth={true}
                        onSelectionChange={value => updateQuestButtonAction("questButtonLeftClickAction", value)}
                    />
                </SettingsRowItem>
                <SettingsRowItem>
                    <SettingsSelect
                        label={t(plugin.questify.settings.questButton.middleClick)}
                        options={questButtonClickManaOptions}
                        value={questButton.questButtonMiddleClickAction}
                        selectionMode="single"
                        disabled={disabled}
                        fullWidth={true}
                        onSelectionChange={value => updateQuestButtonAction("questButtonMiddleClickAction", value)}
                    />
                </SettingsRowItem>
                <SettingsRowItem>
                    <SettingsSelect
                        label={t(plugin.questify.settings.questButton.rightClick)}
                        options={questButtonClickManaOptions}
                        value={questButton.questButtonRightClickAction}
                        selectionMode="single"
                        disabled={disabled}
                        fullWidth={true}
                        onSelectionChange={value => updateQuestButtonAction("questButtonRightClickAction", value)}
                    />
                </SettingsRowItem>
            </SettingsRow>
            <SettingsRow>
                <SettingsRowItem>
                    <SettingsSelect
                        label={t(plugin.questify.settings.questButton.visibility)}
                        options={questButtonDisplayManaOptions}
                        value={questButton.questButtonDisplay}
                        selectionMode="single"
                        disabled={disabled}
                        fullWidth={true}
                        onSelectionChange={updateQuestButtonDisplay}
                        tooltip={{
                            position: "top",
                            text: t(plugin.questify.settings.questButton.visibilityTooltip)
                        }}
                    />
                </SettingsRowItem>
                <SettingsRowItem>
                    <SettingsSelect
                        label={t(plugin.questify.settings.questButton.unclaimedIndicator)}
                        options={questButtonIndicatorManaOptions}
                        value={questButton.questButtonIndicator}
                        selectionMode="single"
                        disabled={disabled}
                        fullWidth={true}
                        onSelectionChange={updateQuestButtonIndicator}
                        tooltip={{
                            position: "top",
                            text: t(plugin.questify.settings.questButton.unclaimedIndicatorTooltip)
                        }}
                    />
                </SettingsRowItem>
                <SettingsRowItem>
                    <SettingsColorPicker
                        label={t(plugin.questify.settings.questButton.badgeColor)}
                        className="quest-button-color-picker"
                        color={questButton.questButtonBadgeColor}
                        disabled={disabled}
                        onChange={updateBadgeColor}
                        showEyeDropper={true}
                    />
                </SettingsRowItem>
            </SettingsRow>
        </SettingsCard>
    );
}
