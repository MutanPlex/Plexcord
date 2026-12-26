/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2026 Vendicated and contributors
 * Copyright (c) 2026 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { plugin, t } from "@api/i18n";
import { definePluginSettings, PlainSettings, SettingsStore } from "@api/Settings";
import ErrorBoundary from "@components/ErrorBoundary";
import { QuestButtonSetting } from "@plugins/questify/components/questButtonSettings";
import { QuestFeaturesSetting } from "@plugins/questify/components/questFeaturesSetting";
import { QuestNotificationsSetting } from "@plugins/questify/components/questNotificationsSetting";
import { QuestRelevancySetting } from "@plugins/questify/components/questRelevancySetting";
import { QuestTilesSetting } from "@plugins/questify/components/questTilesSetting";
import { ReorderQuestsSetting } from "@plugins/questify/components/reorderQuestsSetting";
import { SettingsSearch } from "@plugins/questify/components/settingsSearch";
import { OptionType } from "@utils/types";

import { allQuestRewardTypes, allQuestTaskTypes, autoCompleteQuestTaskTypes, defaultAcknowledgedNotices, defaultAllowChangingDangerousSettings, defaultAutoCompleteQuestCombinations, defaultAutoCompleteQuests, defaultAutoCompleteQuestsSimultaneously, defaultAutoEnrollQuests, defaultClaimedSubsort, defaultCompleteVideoQuestsQuicker, defaultDisableAccountPanelPromo, defaultDisableAccountPanelQuestProgress, defaultDisableFriendsListPromo, defaultDisableMembersListPromo, defaultDisableOrbsAndQuestsBadges, defaultDisableQuestsEverything, defaultDisableSponsoredBanner, defaultExpiredSubsort, defaultHiddenQuestCombinations, defaultHiddenQuestStatuses, defaultHiddenQuestTerms, defaultHideNonAutoCompletableQuests, defaultIgnoredQuestIDs, defaultIgnoredSubsort, defaultIsOnQuestsPage, defaultLastQuestPageFilters, defaultLastQuestPageSort, defaultLeftClickAction, defaultMakeMobileVideoQuestsDesktopCompatible, defaultMiddleClickAction, defaultNewExcludedQuestAlertSound, defaultNewExcludedQuestAlertVolume, defaultNewQuestAlertSound, defaultNewQuestAlertVolume, defaultNotifyOnNewExcludedQuests, defaultNotifyOnNewQuests, defaultNotifyOnQuestComplete, defaultPreventNotificationCombinations, defaultPreventNotificationTerms, defaultPreventVideoQuestsPausing, defaultQuestButtonBadgeColor, defaultQuestButtonBadgeCount, defaultQuestButtonDisplay, defaultQuestButtonIndicator, defaultQuestCompletedAlertSound, defaultQuestCompletedAlertVolume, defaultQuestFetchInterval, defaultQuestOrder, defaultQuestTileClaimedColorSetting, defaultQuestTileExpiredColorSetting, defaultQuestTileGradient, defaultQuestTileIgnoredColorSetting, defaultQuestTilePreload, defaultQuestTileUnclaimedColorSetting, defaultRememberQuestPageFilters, defaultRememberQuestPageSort, defaultResumeInterruptedQuests, defaultResumeQuestIDs, defaultRightClickAction, defaultStaggerSequentialAutoCompletes, defaultUnclaimedSubsort, getQuestCombinationKey, type QuestButtonAction, type QuestButtonDisplayMode, type QuestButtonIndicatorMode, type QuestCombinationKey, type QuestOrderStatus } from "./def";

const MIGRATION_TARGET = 2;

if (PlainSettings.plugins.Questify) {
    let currentSettings = PlainSettings.plugins.Questify;
    const initialMigrationVersion = currentSettings.migrationVersion;
    let migrationVersion = initialMigrationVersion ?? 0;

    // 0 -> 1: Reset Settings
    if (migrationVersion === 0) {
        currentSettings = { enabled: currentSettings.enabled, migrationVersion: 1 };
        PlainSettings.plugins.Questify = currentSettings;
        migrationVersion = 1;
    }

    // 1 -> 2: Migrate included reward/task maps to combination lists
    if (migrationVersion === 1) {
        const oldIncludedTypes = currentSettings.questButtonIncludedTypes && typeof currentSettings.questButtonIncludedTypes === "object"
            ? currentSettings.questButtonIncludedTypes as Record<string | number, unknown>
            : null;
        const oldAutoCompleteTypes = currentSettings.autoCompleteQuestTypes && typeof currentSettings.autoCompleteQuestTypes === "object"
            ? currentSettings.autoCompleteQuestTypes as Record<string, unknown>
            : null;

        if (oldIncludedTypes) {
            const excludedCombinations: QuestCombinationKey[] = [];

            for (const rewardType of allQuestRewardTypes) {
                const rewardIncluded = oldIncludedTypes[rewardType] !== false;

                for (const taskType of allQuestTaskTypes) {
                    const taskIncluded = oldIncludedTypes[taskType] !== false;

                    if (!(rewardIncluded && taskIncluded)) {
                        excludedCombinations.push(getQuestCombinationKey(rewardType, taskType));
                    }
                }
            }

            currentSettings.preventNotificationCombinations = excludedCombinations;
        }

        if (oldAutoCompleteTypes) {
            const enabledTasks = autoCompleteQuestTaskTypes.filter(taskType =>
                oldAutoCompleteTypes[taskType] === true
                && (!oldIncludedTypes || oldIncludedTypes[taskType] !== false)
            );
            const allowedRewards = oldIncludedTypes
                ? allQuestRewardTypes.filter(rewardType => oldIncludedTypes[rewardType] !== false)
                : Array.from(allQuestRewardTypes);
            const autoCompleteCombinations: QuestCombinationKey[] = [];

            for (const rewardType of allowedRewards) {
                for (const taskType of enabledTasks) {
                    autoCompleteCombinations.push(getQuestCombinationKey(rewardType, taskType));
                }
            }

            currentSettings.autoCompleteQuestCombinations = autoCompleteCombinations;
        }

        delete currentSettings.questButtonIncludedTypes;
        delete currentSettings.autoCompleteQuestTypes;
        currentSettings.migrationVersion = 2;
        migrationVersion = 2;
    }

    if (migrationVersion !== initialMigrationVersion) {
        SettingsStore.markAsChanged();
    }
}

export const settings = definePluginSettings({
    migrationVersion: {
        type: OptionType.NUMBER,
        label: () => t(plugin.questify.option.migrationVersion.label),
        description: () => t(plugin.questify.option.migrationVersion.description),
        default: MIGRATION_TARGET,
        hidden: true,
    },
    acknowledgedNotices: {
        label: () => t(plugin.questify.option.acknowledgedNotices.label),
        type: OptionType.CUSTOM,
        description: () => t(plugin.questify.option.acknowledgedNotices.description),
        default: { ...defaultAcknowledgedNotices },
        hidden: true,
    },
    settingsSearch: {
        label: () => t(plugin.questify.option.settingsSearch.label),
        type: OptionType.COMPONENT,
        component: ErrorBoundary.wrap(SettingsSearch) as any,
        description: () => t(plugin.questify.option.settingsSearch.description),
    },
    questFeatures: {
        type: OptionType.COMPONENT,
        component: ErrorBoundary.wrap(QuestFeaturesSetting) as any,
        label: () => t(plugin.questify.option.questFeatures.label),
        description: () => t(plugin.questify.option.questFeatures.description),
    },
    disableQuestsEverything: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.disableQuestsEverything.label),
        description: () => t(plugin.questify.option.disableQuestsEverything.description),
        default: defaultDisableQuestsEverything,
        restartNeeded: true,
        hidden: true,
    },
    disableSponsoredBanner: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.disableSponsoredBanner.label),
        description: () => t(plugin.questify.option.disableSponsoredBanner.description),
        default: defaultDisableSponsoredBanner,
        hidden: true,
    },
    disableAccountPanelPromo: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.disableAccountPanelPromo.label),
        description: () => t(plugin.questify.option.disableAccountPanelPromo.description),
        default: defaultDisableAccountPanelPromo,
        hidden: true,
    },
    disableAccountPanelQuestProgress: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.disableAccountPanelQuestProgress.label),
        description: () => t(plugin.questify.option.disableAccountPanelQuestProgress.description),
        default: defaultDisableAccountPanelQuestProgress,
        restartNeeded: true,
        hidden: true,
    },
    disableOrbsAndQuestsBadges: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.disableOrbsAndQuestsBadges.label),
        description: () => t(plugin.questify.option.disableOrbsAndQuestsBadges.description),
        default: defaultDisableOrbsAndQuestsBadges,
        restartNeeded: true,
        hidden: true,
    },
    disableFriendsListPromo: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.disableFriendsListPromo.label),
        description: () => t(plugin.questify.option.disableFriendsListPromo.description),
        default: defaultDisableFriendsListPromo,
        restartNeeded: true,
        hidden: true,
    },
    disableMembersListPromo: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.disableMembersListPromo.label),
        description: () => t(plugin.questify.option.disableMembersListPromo.description),
        default: defaultDisableMembersListPromo,
        restartNeeded: true,
        hidden: true,
    },
    allowChangingDangerousSettings: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.allowChangingDangerousSettings.label),
        description: () => t(plugin.questify.option.allowChangingDangerousSettings.description),
        default: defaultAllowChangingDangerousSettings,
        hidden: true,
    },
    resumeInterruptedQuests: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.resumeInterruptedQuests.label),
        description: () => t(plugin.questify.option.resumeInterruptedQuests.description),
        default: defaultResumeInterruptedQuests,
        restartNeeded: true,
        hidden: true,
    },
    makeMobileVideoQuestsDesktopCompatible: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.makeMobileVideoQuestsDesktopCompatible.label),
        description: () => t(plugin.questify.option.makeMobileVideoQuestsDesktopCompatible.description),
        default: defaultMakeMobileVideoQuestsDesktopCompatible,
        restartNeeded: true,
        hidden: true,
    },
    hideNonAutoCompletableQuests: {
        label: () => t(plugin.questify.option.hideNonAutoCompletableQuests.label),
        type: OptionType.BOOLEAN,
        description: () => t(plugin.questify.option.hideNonAutoCompletableQuests.description),
        default: defaultHideNonAutoCompletableQuests,
        hidden: true,
    },
    autoEnrollQuests: {
        label: () => t(plugin.questify.option.autoEnrollQuests.label),
        type: OptionType.BOOLEAN,
        description: () => t(plugin.questify.option.autoEnrollQuests.description),
        default: defaultAutoEnrollQuests,
        hidden: true,
    },
    autoCompleteQuests: {
        label: () => t(plugin.questify.option.autoCompleteQuests.label),
        type: OptionType.BOOLEAN,
        description: () => t(plugin.questify.option.autoCompleteQuests.description),
        default: defaultAutoCompleteQuests,
        hidden: true,
    },
    staggerSequentialAutoCompletes: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.staggerSequentialAutoCompletes.label),
        description: () => t(plugin.questify.option.staggerSequentialAutoCompletes.description),
        default: defaultStaggerSequentialAutoCompletes,
        hidden: true,
    },
    autoCompleteQuestsSimultaneously: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.autoCompleteQuestsSimultaneously.label),
        description: () => t(plugin.questify.option.autoCompleteQuestsSimultaneously.description),
        default: defaultAutoCompleteQuestsSimultaneously,
        restartNeeded: true,
        hidden: true,
    },
    completeVideoQuestsQuicker: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.completeVideoQuestsQuicker.label),
        description: () => t(plugin.questify.option.completeVideoQuestsQuicker.description),
        default: defaultCompleteVideoQuestsQuicker,
        restartNeeded: true,
        hidden: true,
    },
    preventVideoQuestsPausing: {
        label: () => t(plugin.questify.option.preventVideoQuestsPausing.label),
        type: OptionType.BOOLEAN,
        description: () => t(plugin.questify.option.preventVideoQuestsPausing.description),
        default: defaultPreventVideoQuestsPausing,
        restartNeeded: true,
        hidden: true,
    },
    autoCompleteQuestCombinations: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.autoCompleteQuestTypes.label),
        description: () => t(plugin.questify.option.autoCompleteQuestTypes.description),
        default: Array.from(defaultAutoCompleteQuestCombinations),
        restartNeeded: true,
        hidden: true,
    },
    questRelevancy: {
        type: OptionType.COMPONENT,
        component: ErrorBoundary.wrap(QuestRelevancySetting) as any,
        label: () => t(plugin.questify.option.questRelevancy.label),
        description: () => t(plugin.questify.option.questRelevancy.description),
    },
    preventNotificationCombinations: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.preventNotificationCombinations.label),
        description: () => t(plugin.questify.option.preventNotificationCombinations.description),
        default: Array.from(defaultPreventNotificationCombinations),
        hidden: true,
    },
    preventNotificationTerms: {
        type: OptionType.STRING,
        label: () => t(plugin.questify.option.preventNotificationTerms.label),
        description: () => t(plugin.questify.option.preventNotificationTerms.description),
        default: defaultPreventNotificationTerms,
        hidden: true,
    },
    hiddenQuestCombinations: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.hiddenQuestCombinations.label),
        description: () => t(plugin.questify.option.hiddenQuestCombinations.description),
        default: Array.from(defaultHiddenQuestCombinations),
        hidden: true,
    },
    hiddenQuestTerms: {
        type: OptionType.STRING,
        label: () => t(plugin.questify.option.hiddenQuestTerms.label),
        description: () => t(plugin.questify.option.hiddenQuestTerms.description),
        default: defaultHiddenQuestTerms,
        hidden: true,
    },
    questButton: {
        type: OptionType.COMPONENT,
        component: ErrorBoundary.wrap(QuestButtonSetting) as any,
        label: () => t(plugin.questify.option.questButton.label),
        description: () => t(plugin.questify.option.questButton.description),
    },
    questButtonDisplay: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.questButtonDisplay.label),
        description: () => t(plugin.questify.option.questButtonDisplay.description),
        default: defaultQuestButtonDisplay as QuestButtonDisplayMode,
        restartNeeded: true,
        hidden: true,
    },
    questButtonIndicator: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.questButtonIndicator.label),
        description: () => t(plugin.questify.option.questButtonIndicator.description),
        default: defaultQuestButtonIndicator as QuestButtonIndicatorMode,
        hidden: true,
    },
    questButtonBadgeCount: {
        type: OptionType.NUMBER,
        label: () => t(plugin.questify.option.questButtonBadgeCount.label),
        description: () => t(plugin.questify.option.questButtonBadgeCount.description),
        default: defaultQuestButtonBadgeCount,
        hidden: true,
    },
    questButtonBadgeColor: {
        type: OptionType.NUMBER | OptionType.CUSTOM,
        label: () => t(plugin.questify.option.questButtonBadgeColor.label),
        description: () => t(plugin.questify.option.questButtonBadgeColor.description),
        default: defaultQuestButtonBadgeColor as number | null,
        hidden: true,
    },
    questButtonLeftClickAction: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.questButtonLeftClickAction.label),
        description: () => t(plugin.questify.option.questButtonLeftClickAction.description),
        default: defaultLeftClickAction as QuestButtonAction,
        hidden: true,
    },
    questButtonMiddleClickAction: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.questButtonMiddleClickAction.label),
        description: () => t(plugin.questify.option.questButtonMiddleClickAction.description),
        default: defaultMiddleClickAction as QuestButtonAction,
        hidden: true,
    },
    questButtonRightClickAction: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.questButtonRightClickAction.label),
        description: () => t(plugin.questify.option.questButtonRightClickAction.description),
        default: defaultRightClickAction as QuestButtonAction,
        hidden: true,
    },
    questNotifications: {
        type: OptionType.COMPONENT,
        component: ErrorBoundary.wrap(QuestNotificationsSetting) as any,
        label: () => t(plugin.questify.option.questNotifications.label),
        description: () => t(plugin.questify.option.questNotifications.description),
    },
    notifyOnQuestComplete: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.notifyOnQuestComplete.label),
        description: () => t(plugin.questify.option.notifyOnQuestComplete.description),
        default: defaultNotifyOnQuestComplete,
        hidden: true,
    },
    notifyOnNewQuests: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.notifyOnNewQuests.label),
        description: () => t(plugin.questify.option.notifyOnNewQuests.description),
        default: defaultNotifyOnNewQuests,
        hidden: true,
    },
    notifyOnNewExcludedQuests: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.notifyOnNewExcludedQuests.label),
        description: () => t(plugin.questify.option.notifyOnNewExcludedQuests.description),
        default: defaultNotifyOnNewExcludedQuests,
        hidden: true,
    },
    questCompletedAlertSound: {
        type: OptionType.STRING | OptionType.CUSTOM,
        label: () => t(plugin.questify.option.questCompletedAlertSound.label),
        description: () => t(plugin.questify.option.questCompletedAlertSound.description),
        default: defaultQuestCompletedAlertSound as string | null,
        hidden: true,
    },
    questCompletedAlertVolume: {
        type: OptionType.NUMBER,
        label: () => t(plugin.questify.option.questCompletedAlertVolume.label),
        description: () => t(plugin.questify.option.questCompletedAlertVolume.description),
        default: defaultQuestCompletedAlertVolume,
        hidden: true,
    },
    questFetchInterval: {
        type: OptionType.NUMBER,
        label: () => t(plugin.questify.option.questFetchInterval.label),
        description: () => t(plugin.questify.option.questFetchInterval.description),
        default: defaultQuestFetchInterval,
        hidden: true,
    },
    newQuestAlertSound: {
        type: OptionType.STRING | OptionType.CUSTOM,
        label: () => t(plugin.questify.option.newQuestAlertSound.label),
        description: () => t(plugin.questify.option.newQuestAlertSound.description),
        default: defaultNewQuestAlertSound as string | null,
        hidden: true,
    },
    newQuestAlertVolume: {
        type: OptionType.NUMBER,
        label: () => t(plugin.questify.option.newQuestAlertVolume.label),
        description: () => t(plugin.questify.option.newQuestAlertVolume.description),
        default: defaultNewQuestAlertVolume,
        hidden: true,
    },
    newExcludedQuestAlertSound: {
        type: OptionType.STRING | OptionType.CUSTOM,
        label: () => t(plugin.questify.option.newExcludedQuestAlertSound.label),
        description: () => t(plugin.questify.option.newExcludedQuestAlertSound.description),
        default: defaultNewExcludedQuestAlertSound as string | null,
        hidden: true,
    },
    newExcludedQuestAlertVolume: {
        type: OptionType.NUMBER,
        label: () => t(plugin.questify.option.newExcludedQuestAlertVolume.label),
        description: () => t(plugin.questify.option.newExcludedQuestAlertVolume.description),
        default: defaultNewExcludedQuestAlertVolume,
        hidden: true,
    },
    questTiles: {
        type: OptionType.COMPONENT,
        component: ErrorBoundary.wrap(QuestTilesSetting) as any,
        label: () => t(plugin.questify.option.questTiles.label),
        description: () => t(plugin.questify.option.questTiles.description),
    },
    questTileUnclaimedColor: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.questTileUnclaimedColor.label),
        description: () => t(plugin.questify.option.questTileUnclaimedColor.description),
        default: { ...defaultQuestTileUnclaimedColorSetting },
        hidden: true,
    },
    questTileClaimedColor: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.questTileClaimedColor.label),
        description: () => t(plugin.questify.option.questTileClaimedColor.description),
        default: { ...defaultQuestTileClaimedColorSetting },
        hidden: true,
    },
    questTileIgnoredColor: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.questTileIgnoredColor.label),
        description: () => t(plugin.questify.option.questTileIgnoredColor.description),
        default: { ...defaultQuestTileIgnoredColorSetting },
        hidden: true,
    },
    questTileExpiredColor: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.questTileExpiredColor.label),
        description: () => t(plugin.questify.option.questTileExpiredColor.description),
        default: { ...defaultQuestTileExpiredColorSetting },
        hidden: true,
    },
    questTileGradient: {
        type: OptionType.STRING,
        label: () => t(plugin.questify.option.questTileGradient.label),
        description: () => t(plugin.questify.option.questTileGradient.description),
        default: defaultQuestTileGradient,
        hidden: true,
    },
    questTilePreload: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.questTilePreload.label),
        description: () => t(plugin.questify.option.questTilePreload.description),
        default: defaultQuestTilePreload,
        hidden: true,
    },
    reorderQuests: {
        type: OptionType.COMPONENT,
        label: () => t(plugin.questify.option.reorderQuests.label),
        description: () => t(plugin.questify.option.reorderQuests.description),
        component: ErrorBoundary.wrap(ReorderQuestsSetting) as any,
    },
    questOrder: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.questOrder.label),
        description: () => t(plugin.questify.option.questOrder.description),
        default: Array.from(defaultQuestOrder) as QuestOrderStatus[],
        hidden: true,
    },
    hiddenQuestStatuses: {
        label: () => t(plugin.questify.option.hiddenQuestStatuses.label),
        type: OptionType.CUSTOM,
        description: () => t(plugin.questify.option.hiddenQuestStatuses.description),
        default: Array.from(defaultHiddenQuestStatuses),
        hidden: true,
    },
    unclaimedSubsort: {
        type: OptionType.STRING,
        label: () => t(plugin.questify.option.unclaimedSubsort.label),
        description: () => t(plugin.questify.option.unclaimedSubsort.description),
        default: defaultUnclaimedSubsort,
        hidden: true,
    },
    claimedSubsort: {
        type: OptionType.STRING,
        label: () => t(plugin.questify.option.claimedSubsort.label),
        description: () => t(plugin.questify.option.claimedSubsort.description),
        default: defaultClaimedSubsort,
        hidden: true,
    },
    ignoredSubsort: {
        type: OptionType.STRING,
        label: () => t(plugin.questify.option.ignoredSubsort.label),
        description: () => t(plugin.questify.option.ignoredSubsort.description),
        default: defaultIgnoredSubsort,
        hidden: true,
    },
    expiredSubsort: {
        type: OptionType.STRING,
        label: () => t(plugin.questify.option.expiredSubsort.label),
        description: () => t(plugin.questify.option.expiredSubsort.description),
        default: defaultExpiredSubsort,
        hidden: true,
    },
    isOnQuestsPage: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.isOnQuestsPage.label),
        description: () => t(plugin.questify.option.isOnQuestsPage.description),
        default: defaultIsOnQuestsPage,
        hidden: true,
    },
    rememberQuestPageSort: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.rememberQuestPageSort.label),
        description: () => t(plugin.questify.option.rememberQuestPageSort.description),
        default: defaultRememberQuestPageSort,
        hidden: true,
    },
    rememberQuestPageFilters: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.questify.option.rememberQuestPageFilters.label),
        description: () => t(plugin.questify.option.rememberQuestPageFilters.description),
        default: defaultRememberQuestPageFilters,
        hidden: true,
    },
    lastQuestPageSort: {
        type: OptionType.STRING,
        label: () => t(plugin.questify.option.lastQuestPageSort.label),
        description: () => t(plugin.questify.option.lastQuestPageSort.description),
        default: defaultLastQuestPageSort,
        hidden: true,
    },
    lastQuestPageFilters: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.lastQuestPageFilters.label),
        description: () => t(plugin.questify.option.lastQuestPageFilters.description),
        default: defaultLastQuestPageFilters,
        hidden: true,
    },
    ignoredQuestIDs: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.ignoredQuestIDs.label),
        description: () => t(plugin.questify.option.ignoredQuestIDs.description),
        default: defaultIgnoredQuestIDs,
        hidden: true,
    },
    resumeQuestIDs: {
        type: OptionType.CUSTOM,
        label: () => t(plugin.questify.option.resumeQuestIDs.label),
        description: () => t(plugin.questify.option.resumeQuestIDs.description),
        default: defaultResumeQuestIDs,
        hidden: true,
    },
}).withPrivateSettings<{
    usedKonamiCode?: boolean;
    autoEnrollQuestsUnpaused?: boolean;
    autoCompleteQuestsUnpaused?: boolean;
    enrollmentRateLimitBlockedUntil?: Record<string, number>;
}>();
