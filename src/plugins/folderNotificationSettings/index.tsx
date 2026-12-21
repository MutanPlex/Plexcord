/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2026 Vendicated and contributors
 * Copyright (c) 2026 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { NavContextMenuPatchCallback } from "@api/ContextMenu";
import { plugin, t } from "@api/i18n";
import { GuildFolder } from "@plexcord/discord-types";
import { UserNotificationSetting } from "@plexcord/discord-types/enums";
import { PcDevs } from "@utils/constants";
import definePlugin from "@utils/types";
import { findByPropsLazy } from "@webpack";
import { Menu, showToast, SortedGuildStore, UserGuildSettingsStore, useStateFromStores } from "@webpack/common";

const { updateGuildNotificationSettings } = findByPropsLazy("updateGuildNotificationSettings");

const muteFolder = (muteValue: boolean, folder: GuildFolder) => {
    let guildsMuted = 0;
    folder.guildIds.forEach(guildId => {
        if (UserGuildSettingsStore.isMuted(guildId) !== muteValue) {
            updateGuildNotificationSettings(guildId, { muted: muteValue });
            guildsMuted += 1;
        }
    });
    showToast({
        text: t(muteValue ? plugin.folderNotificationSettings.toast.muted : plugin.folderNotificationSettings.toast.unmuted, { count: guildsMuted, folder: folder.folderName ?? t(plugin.folderNotificationSettings.toast.oneFolder) }),
        variant: guildsMuted > 0 ? "success" : "default"
    });
};

const getNotificationLabel = (setting: UserNotificationSetting) => {
    switch (setting) {
        case UserNotificationSetting.ALL_MESSAGES: return t(plugin.folderNotificationSettings.context.allMessages);
        case UserNotificationSetting.ONLY_MENTIONS: return t(plugin.folderNotificationSettings.context.onlyMentions);
        default: return t(plugin.folderNotificationSettings.context.nothing);
    }
};

const notificationSettingsContext: NavContextMenuPatchCallback = (children, { folderId }: { folderId?: number; }) => {
    if (folderId) {
        const folder: GuildFolder = SortedGuildStore.getGuildFolderById(folderId);

        children.push(
            <Menu.MenuSeparator />,
        );
        if (folder.guildIds.find(guildId => !UserGuildSettingsStore.isMuted(guildId))) {
            children.push(
                <Menu.MenuItem
                    id="pc-folderNotifications-muteFolder"
                    label={t(plugin.folderNotificationSettings.context.muteFolder)}
                    action={() => { muteFolder(true, folder); }}
                />
            );
        }
        if (folder.guildIds.find(guildId => UserGuildSettingsStore.isMuted(guildId))) {
            children.push(
                <Menu.MenuItem
                    id="pc-folderNotifications-unmuteFolder"
                    label={t(plugin.folderNotificationSettings.context.unmuteFolder)}
                    action={() => { muteFolder(false, folder); }}
                />
            );
        }

        const folderSettings = useStateFromStores([SortedGuildStore, UserGuildSettingsStore], () => {
            const ids: string[] = SortedGuildStore.getGuildFolderById(folderId)?.guildIds;

            const first = {
                notifSetting: UserGuildSettingsStore.getMessageNotifications(ids[0]),
                suppressEveryone: UserGuildSettingsStore.isSuppressEveryoneEnabled(ids[0]),
                suppressRoles: UserGuildSettingsStore.isSuppressRolesEnabled(ids[0])
            };

            const notifSetting = ids.every(id => UserGuildSettingsStore.getMessageNotifications(id) === first.notifSetting)
                ? first.notifSetting
                : undefined;
            const suppressEveryone = ids.every(id => UserGuildSettingsStore.isSuppressEveryoneEnabled(id) === first.suppressEveryone)
                ? first.suppressEveryone
                : false;
            const suppressRoles = ids.every(id => UserGuildSettingsStore.isSuppressRolesEnabled(id) === first.suppressRoles)
                ? first.suppressRoles
                : false;

            return {
                notifSetting: notifSetting,
                suppressEveryone: suppressEveryone,
                suppressRoles: suppressRoles
            };
        },
            [folderId]
        );

        const changeNotifSetting = (target: UserNotificationSetting) => {
            let guildsChanged = 0;
            folder.guildIds.forEach(guildId => {
                if (UserGuildSettingsStore.getMessageNotifications(guildId) !== target) {
                    updateGuildNotificationSettings(guildId, { message_notifications: target });
                    guildsChanged += 1;
                }
            });
            showToast({
                text: t(plugin.folderNotificationSettings.toast.notificationsUpdated, { count: guildsChanged, folder: folder.folderName ?? t(plugin.folderNotificationSettings.toast.oneFolder) }),
                variant: guildsChanged > 0 ? "success" : "default"
            });
        };

        const toggleSuppression = (type: "everyone" | "role") => {
            const toChange = folder.guildIds.filter(id => type === "everyone"
                ? UserGuildSettingsStore.isSuppressEveryoneEnabled(id) === folderSettings.suppressEveryone
                : UserGuildSettingsStore.isSuppressRolesEnabled(id) === folderSettings.suppressRoles
            );
            const update = type === "everyone"
                ? { suppress_everyone: !folderSettings.suppressEveryone }
                : { suppress_roles: !folderSettings.suppressRoles };

            toChange.forEach(id => { updateGuildNotificationSettings(id, update); });

            showToast({
                text: t(plugin.folderNotificationSettings.toast.suppressionUpdated, { count: toChange.length, folder: folder.folderName ?? t(plugin.folderNotificationSettings.toast.oneFolder) }),
                variant: toChange.length > 0 ? "success" : "default"
            });
        };

        children.push(
            <Menu.MenuItem
                id="pc-folderNotifications-notificationSettings"
                label={t(plugin.folderNotificationSettings.context.notificationSettings)}
                subtext={folderSettings.notifSetting === undefined ? t(plugin.folderNotificationSettings.context.mixed) : getNotificationLabel(folderSettings.notifSetting)}>
                <Menu.MenuRadioItem
                    id="pc-folderNotifications-allMessages"
                    group="notificationType"
                    label={getNotificationLabel(UserNotificationSetting.ALL_MESSAGES)}
                    checked={folderSettings.notifSetting === UserNotificationSetting.ALL_MESSAGES}
                    action={() => changeNotifSetting(UserNotificationSetting.ALL_MESSAGES)} />
                <Menu.MenuRadioItem
                    id="pc-folderNotifications-onlyMentions"
                    group="notificationType"
                    label={getNotificationLabel(UserNotificationSetting.ONLY_MENTIONS)}
                    checked={folderSettings.notifSetting === UserNotificationSetting.ONLY_MENTIONS}
                    action={() => changeNotifSetting(UserNotificationSetting.ONLY_MENTIONS)} />
                <Menu.MenuRadioItem
                    id="pc-folderNotifications-nothing"
                    group="notificationType"
                    label={getNotificationLabel(UserNotificationSetting.NO_MESSAGES)}
                    checked={folderSettings.notifSetting === UserNotificationSetting.NO_MESSAGES}
                    action={() => changeNotifSetting(UserNotificationSetting.NO_MESSAGES)} />

                <Menu.MenuSeparator />

                <Menu.MenuCheckboxItem
                    id="pc-folderNotifications-suppressEveryone"
                    label={t(plugin.folderNotificationSettings.context.suppressEveryone)}
                    checked={folderSettings.suppressEveryone}
                    action={() => toggleSuppression("everyone")}
                />
                <Menu.MenuCheckboxItem
                    id="pc-folderNotifications-suppressRoleMentions"
                    label={t(plugin.folderNotificationSettings.context.suppressRoles)}
                    checked={folderSettings.suppressRoles}
                    action={() => toggleSuppression("role")}
                />
            </Menu.MenuItem>
        );
    }
};

export default definePlugin({
    name: "FolderNotificationSettings",
    description: () => t(plugin.folderNotificationSettings.description),
    authors: [PcDevs.rusk],
    tags: ["servers", "notifications", "utility"],

    contextMenus: {
        "guild-context": notificationSettingsContext,
    }
});
