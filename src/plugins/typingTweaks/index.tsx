/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2023 Vendicated and contributors
 * Copyright (c) 2025 MutanPlex
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { plugin, t } from "@api/i18n";
import { isPluginEnabled } from "@api/PluginManager";
import { definePluginSettings, migratePluginToSettings, Settings } from "@api/Settings";
import ErrorBoundary from "@components/ErrorBoundary";
import { Channel, User } from "@plexcord/discord-types";
import { getCustomColorString } from "@plugins/customUserColors";
import { getNameColor } from "@plugins/editUsers/data";
import { useUserAvatarURL } from "@plugins/editUsers/images";
import showMeYourName from "@plugins/showMeYourName";
import { Devs, PcDevs } from "@utils/constants";
import { classNameFactory } from "@utils/css";
import { openUserProfile } from "@utils/discord";
import { isNonNullish } from "@utils/guards";
import { areArraysTheSame } from "@utils/react";
import definePlugin, { OptionType } from "@utils/types";
import { AuthenticationStore, Avatar, GuildMemberStore, React, RelationshipStore, TypingStore, UsernameUtils, UserStore, useStateFromStores } from "@webpack/common";
import type { ReactNode } from "react";

import managedStyle from "./style.css?managed";

const cl = classNameFactory("pc-typing-tweaks-");
const settings = definePluginSettings({
    showAvatars: {
        label: () => t(plugin.typingTweaks.option.showAvatars.label),
        description: () => t(plugin.typingTweaks.option.showAvatars.description),
        type: OptionType.BOOLEAN,
        default: true
    },
    showRoleColors: {
        label: () => t(plugin.typingTweaks.option.showRoleColors.label),
        description: () => t(plugin.typingTweaks.option.showRoleColors.description),
        type: OptionType.BOOLEAN,
        default: true
    },
    alternativeFormatting: {
        label: () => t(plugin.typingTweaks.option.alternativeFormatting.label),
        description: () => t(plugin.typingTweaks.option.alternativeFormatting.description),
        type: OptionType.BOOLEAN,
        default: true
    },
    amITyping: {
        label: () => t(plugin.typingTweaks.option.amITyping.label),
        description: () => t(plugin.typingTweaks.option.amITyping.description),
        type: OptionType.BOOLEAN,
        default: false,
        restartNeeded: true
    }
});

function useTypingUsers(channel: Channel | undefined): User[] {
    const typingUserIds = useStateFromStores(
        [TypingStore, AuthenticationStore, RelationshipStore],
        () => {
            if (channel == null) {
                return [];
            }

            const myId = AuthenticationStore.getId();
            return Object.keys(TypingStore.getTypingUsers(channel.id))
                .filter(id => {
                    if (!id || RelationshipStore.isBlockedOrIgnored(id)) return false;
                    if (id === myId) return settings.store.amITyping;
                    return true;
                });
        },
        [channel?.id],
        areArraysTheSame
    );

    return typingUserIds
        .map(id => UserStore.getUser(id))
        .filter(isNonNullish);
}

interface SeveralUsersProps {
    users: User[];
    count: number;
    guildId: string | undefined;
}

export const buildSeveralUsers = ErrorBoundary.wrap(function ({ users, count, guildId }: SeveralUsersProps) {
    return (
        <>
            {users.slice(0, count).map(user => (
                <React.Fragment key={user.id}>
                    <TypingUser user={user} guildId={guildId} />
                    {", "}
                </React.Fragment>
            ))}
            {t(plugin.typingTweaks.others.areTyping, { count })}
        </>
    );
}, { noop: true });

interface TypingUserProps {
    user: User;
    guildId: string | undefined;
}

function getDisplayName(user: User, guildId: string | undefined) {
    if (isPluginEnabled(showMeYourName.name)) {
        const name = showMeYourName.getTypingMemberListProfilesReactionsVoiceNameText({
            user,
            guildId,
            type: "typingIndicator"
        });
        if (name) return name;
    }

    const nickname = guildId
        ? GuildMemberStore.getNick(guildId, user.id)
        : RelationshipStore.getNickname(user.id);

    return nickname || UsernameUtils.getName(user);
}

function typingUserColor(guildId: string | undefined, userId: string): string | undefined {
    if (!settings.store.showRoleColors) return;

    if (Settings.plugins.CustomUserColors.enabled) {
        const customColor = getCustomColorString(userId, true);
        if (customColor) return customColor;
    }

    return guildId ? GuildMemberStore.getMember(guildId, userId)?.colorString : undefined;
}

const TypingUser = ErrorBoundary.wrap(function TypingUser({ user, guildId }: TypingUserProps) {
    const avatarUrl = useUserAvatarURL(user, guildId, 128);
    const roleColor = typingUserColor(guildId, user.id);

    return (
        <strong
            className={cl("user")}
            role="button"
            onClick={() => openUserProfile(user.id)}
            style={{
                color: settings.store.showRoleColors ? getNameColor(user.id, roleColor) ?? roleColor : undefined,
            }}
        >
            {settings.store.showAvatars && (
                <Avatar
                    className={cl("avatar")}
                    size="SIZE_16"
                    src={avatarUrl} />
            )}
            {getDisplayName(user, guildId)}
        </strong>
    );
}, { noop: true });

interface TypingUsersProps {
    channel?: Channel;
    typingUsers?: string[];
    children: ReactNode;
}

function isUserName(child: ReactNode) {
    if (React.isValidElement(child)) {
        return child.type === "strong";
    }

    return child != null && typeof child !== "string";
}

const TypingUsers = ErrorBoundary.wrap(function TypingUsers({ channel, typingUsers, children }: TypingUsersProps) {
    const users = useTypingUsers(channel);
    const guildId = channel?.guild_id;

    if (settings.store.alternativeFormatting && (typingUsers?.length ?? 0) > 3 && users.length > 3) {
        return buildSeveralUsers({ users, count: users.length - 2, guildId });
    }

    if (!Array.isArray(children) || children.filter(isUserName).length > users.length) {
        return children;
    }

    let userIndex = 0;

    return children.map(child => {
        if (!isUserName(child)) {
            return child;
        }

        const user = users[userIndex++];
        return <TypingUser key={user.id} guildId={guildId} user={user} />;
    });
}, { noop: true });

migratePluginToSettings(true, "TypingTweaks", "AmITyping", "amITyping");
export default definePlugin({
    name: "TypingTweaks",
    description: () => t(plugin.typingTweaks.description),
    authors: [Devs.zt, Devs.sadan, PcDevs.MrDiamond, PcDevs.MutanPlex],
    tags: ["chat", "appearance", "utility"],
    settings,

    managedStyle,

    patches: [
        {
            find: "#{intl::SEVERAL_USERS_TYPING_STRONG}",
            replacement: {
                match: /"aria-hidden":!0,children:(?=(\i))(?<=\1=.{0,100}?#{intl::MULTIPLE_USERS_TYPING_STRONG}.+?)/,
                replace: "$&$self.renderTypingUsers({channel:arguments[0]?.channel,typingUsers:arguments[0]?.typingUsers,children:$1}),_children:"
            }
        },
        {
            find: "this.handleDismissInviteEducation",
            predicate: () => settings.store.amITyping,
            replacement: {
                match: /\.filter\((\i)=>\1!==\i\?\.id\)/,
                replace: ""
            }
        }
    ],

    renderTypingUsers: (props: TypingUsersProps) => <TypingUsers {...props} />
});
