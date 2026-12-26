/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2026 Vendicated and contributors
 * Copyright (c) 2026 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { plugin, t } from "@api/i18n";
import { getQuestifySettings, useQuestifySettings } from "@plugins/questify/settings/access";
import { allQuestTaskTypes, type QuestCombinationKey } from "@plugins/questify/settings/def";
import { validateIgnoredQuests } from "@plugins/questify/settings/ignoredQuests";
import { useCallback, useEffect, useRef, useState } from "@webpack/common";
import type { JSX } from "react";

import { useQuestCombinationSelectProps } from "./questCombinationSelect";
import { SettingsCard, SettingsComboSelect, SettingsDescription, SettingsHeader, SettingsSubheader, SettingsTextInput } from "./shared";

const TERMS_DEBOUNCE_MS = 400;

export function QuestRelevancySetting(): JSX.Element {
    const questRelevancy = useQuestifySettings([
        "disableQuestsEverything",
        "preventNotificationCombinations",
        "preventNotificationTerms",
        "hiddenQuestCombinations",
        "hiddenQuestTerms",
    ]);

    const disabled = questRelevancy.disableQuestsEverything;
    const [preventTermsInput, setPreventTermsInput] = useState(questRelevancy.preventNotificationTerms);
    const [hiddenTermsInput, setHiddenTermsInput] = useState(questRelevancy.hiddenQuestTerms);
    const latestPreventTerms = useRef(preventTermsInput);
    const latestHiddenTerms = useRef(hiddenTermsInput);
    const lastCommittedPreventTerms = useRef(questRelevancy.preventNotificationTerms);
    const lastCommittedHiddenTerms = useRef(questRelevancy.hiddenQuestTerms);

    latestPreventTerms.current = preventTermsInput;
    latestHiddenTerms.current = hiddenTermsInput;

    useEffect(() => {
        if (questRelevancy.preventNotificationTerms !== lastCommittedPreventTerms.current) {
            lastCommittedPreventTerms.current = questRelevancy.preventNotificationTerms;
            setPreventTermsInput(questRelevancy.preventNotificationTerms);
        }
    }, [questRelevancy.preventNotificationTerms]);

    useEffect(() => {
        if (questRelevancy.hiddenQuestTerms !== lastCommittedHiddenTerms.current) {
            lastCommittedHiddenTerms.current = questRelevancy.hiddenQuestTerms;
            setHiddenTermsInput(questRelevancy.hiddenQuestTerms);
        }
    }, [questRelevancy.hiddenQuestTerms]);

    const commitPreventNotificationTerms = useCallback((value: string) => {
        lastCommittedPreventTerms.current = value;

        if (getQuestifySettings().preventNotificationTerms === value) {
            return;
        }

        getQuestifySettings().preventNotificationTerms = value;
        validateIgnoredQuests();
    }, []);

    const commitHiddenQuestTerms = useCallback((value: string) => {
        lastCommittedHiddenTerms.current = value;

        if (getQuestifySettings().hiddenQuestTerms === value) {
            return;
        }

        getQuestifySettings().hiddenQuestTerms = value;
        validateIgnoredQuests();
    }, []);

    useEffect(() => {
        if (preventTermsInput === questRelevancy.preventNotificationTerms) {
            return;
        }

        const timeout = setTimeout(() => commitPreventNotificationTerms(preventTermsInput), TERMS_DEBOUNCE_MS);

        return () => clearTimeout(timeout);
    }, [preventTermsInput, questRelevancy.preventNotificationTerms, commitPreventNotificationTerms]);

    useEffect(() => () => {
        commitPreventNotificationTerms(latestPreventTerms.current);
        commitHiddenQuestTerms(latestHiddenTerms.current);
    }, [commitPreventNotificationTerms, commitHiddenQuestTerms]);

    const updatePreventNotificationCombinations = useCallback((combinations: QuestCombinationKey[]) => {
        getQuestifySettings().preventNotificationCombinations = combinations;
        validateIgnoredQuests();
    }, []);

    const updateHiddenQuestCombinations = useCallback((combinations: QuestCombinationKey[]) => {
        getQuestifySettings().hiddenQuestCombinations = combinations;
        validateIgnoredQuests();
    }, []);

    const preventNotificationComboProps = useQuestCombinationSelectProps({ value: questRelevancy.preventNotificationCombinations, onChange: updatePreventNotificationCombinations, taskTypes: allQuestTaskTypes });
    const hiddenQuestComboProps = useQuestCombinationSelectProps({ value: questRelevancy.hiddenQuestCombinations, onChange: updateHiddenQuestCombinations, taskTypes: allQuestTaskTypes });

    return (
        <SettingsCard>
            <SettingsHeader>{t(plugin.questify.settings.questRelevancy.title)}</SettingsHeader>
            <SettingsDescription>{t(plugin.questify.settings.questRelevancy.description)}</SettingsDescription>
            <SettingsSubheader>{t(plugin.questify.settings.questRelevancy.preventNotifications)}</SettingsSubheader>
            <SettingsComboSelect
                label={t(plugin.questify.settings.questRelevancy.preventCombinations)}
                disabled={disabled}
                maxOptionsVisible={7}
                placeholder={t(plugin.questify.settings.questFeatures.autoCompleteTypesPlaceholder)}
                {...preventNotificationComboProps}
            />
            <SettingsTextInput
                className="margin-top-9"
                label={t(plugin.questify.settings.questRelevancy.preventTerms)}
                value={preventTermsInput}
                disabled={disabled}
                placeholder={t(plugin.questify.settings.questRelevancy.termsPlaceholder)}
                onChange={setPreventTermsInput}
                onBlur={() => commitPreventNotificationTerms(preventTermsInput)}
                onKeyDown={event => {
                    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                        commitPreventNotificationTerms(preventTermsInput);
                    }
                }}
                tooltip={{
                    position: "top",
                    wider: true,
                    text: t(plugin.questify.settings.questRelevancy.termsTooltip)
                }}
            />
            <SettingsSubheader>{t(plugin.questify.settings.questRelevancy.hideQuests)}</SettingsSubheader>
            <SettingsComboSelect
                label={t(plugin.questify.settings.questRelevancy.hiddenCombinations)}
                disabled={disabled}
                maxOptionsVisible={7}
                placeholder={t(plugin.questify.settings.questFeatures.autoCompleteTypesPlaceholder)}
                {...hiddenQuestComboProps}
            />
            <SettingsTextInput
                className="margin-top-9"
                label={t(plugin.questify.settings.questRelevancy.hiddenTerms)}
                value={hiddenTermsInput}
                disabled={disabled}
                placeholder={t(plugin.questify.settings.questRelevancy.termsPlaceholder)}
                onChange={setHiddenTermsInput}
                onBlur={() => commitHiddenQuestTerms(hiddenTermsInput)}
                onKeyDown={event => {
                    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                        commitHiddenQuestTerms(hiddenTermsInput);
                    }
                }}
                tooltip={{
                    position: "top",
                    wider: true,
                    text: t(plugin.questify.settings.questRelevancy.termsTooltip)
                }}
            />
        </SettingsCard>
    );
}
