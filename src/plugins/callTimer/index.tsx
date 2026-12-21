/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2024 Vendicated and contributors
 * Copyright (c) 2025 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { plugin, t } from "@api/i18n";
import { definePluginSettings, migratePluginToSettings, migrateSettingsFromPlugin } from "@api/Settings";
import ErrorBoundary from "@components/ErrorBoundary";
import { Paragraph } from "@components/Paragraph";
import type { Channel, PassiveUpdateState, User, VoiceState } from "@plexcord/discord-types";
import roleColorEverywhere from "@plugins/roleColorEverywhere";
import { Devs, PcDevs } from "@utils/constants";
import { classNameFactory } from "@utils/css";
import { useFixedTimer, useTimer } from "@utils/react";
import { formatDuration, formatDurationMs } from "@utils/text";
import definePlugin, { OptionType } from "@utils/types";
import { FluxDispatcher, GuildStore, React, Tooltip, UserStore, useStateFromStores, VoiceStateStore } from "@webpack/common";

import alignedChatInputFix from "./alignedChatInputFix.css?managed";

const fixCss = `
    .voiceUser__07f91 .container__394db .chipletParent__394db {
        top: -5px;
    }

    .voiceUser__07f91 .content__07f91 {
        padding: 0px var(--space-xs);
    }
`;

const cl = classNameFactory("pc-callTimer-");

export const settings = definePluginSettings({
    format: {
        label: () => t(plugin.callTimer.option.format.label),
        description: () => t(plugin.callTimer.option.format.description),
        type: OptionType.SELECT,
        options: [
            {
                label: "30:23:00:42",
                value: "stopwatch",
                default: true
            },
            {
                label: () => t(plugin.callTimer.option.format.human),
                value: "human"
            }
        ] as const
    },
    allCallTimers: {
        label: () => t(plugin.callTimer.option.allCallTimers.label),
        description: () => t(plugin.callTimer.option.allCallTimers.description),
        type: OptionType.BOOLEAN,
        restartNeeded: true,
        default: true
    },
    showWithoutHover: {
        label: () => t(plugin.callTimer.option.showWithoutHover.label),
        description: () => t(plugin.callTimer.option.showWithoutHover.description),
        type: OptionType.BOOLEAN,
        restartNeeded: true,
        default: true
    },
    showRoleColor: {
        label: () => t(plugin.callTimer.option.showRoleColor.label),
        description: () => t(plugin.callTimer.option.showRoleColor.description),
        type: OptionType.BOOLEAN,
        restartNeeded: false,
        default: false
    },
    trackSelf: {
        label: () => t(plugin.callTimer.option.trackSelf.label),
        description: () => t(plugin.callTimer.option.trackSelf.description),
        type: OptionType.BOOLEAN,
        restartNeeded: false,
        default: true
    },
    showSeconds: {
        label: () => t(plugin.callTimer.option.showSeconds.label),
        description: () => t(plugin.callTimer.option.showSeconds.description),
        type: OptionType.BOOLEAN,
        restartNeeded: false,
        default: true
    },
    watchLargeGuilds: {
        label: () => t(plugin.callTimer.option.watchLargeGuilds.label),
        description: () => t(plugin.callTimer.option.watchLargeGuilds.description),
        type: OptionType.BOOLEAN,
        restartNeeded: true,
        default: true
    },
    fixUI: {
        label: () => t(plugin.callTimer.option.fixUI.label),
        description: () => t(plugin.callTimer.option.fixUI.description),
        type: OptionType.BOOLEAN,
        restartNeeded: true,
        default: false
    },
    showInHoverCard: {
        label: () => t(plugin.callTimer.option.showInHoverCard.label),
        description: () => t(plugin.callTimer.option.showInHoverCard.description),
        type: OptionType.BOOLEAN,
        default: true,
        restartNeeded: true
    }
});

// Save the join time of all users in a Map
type userJoinData = { channelId: string, time: number; guildId: string | null; };
const userJoinTimes = new Map<string, userJoinData>();

/**
 * The function `addUserJoinTime` stores the join time of a user in a specific channel within a guild.
 * @param {string} userId - The `userId` parameter is a string that represents the unique identifier of
 * the user who is joining a channel in a guild.
 * @param {string} channelId - The `channelId` parameter represents the unique identifier of the
 * channel where the user joined.
 * @param {string} guildId - The `guildId` parameter in the `addUserJoinTime` function represents the
 * unique identifier of the guild (server) to which the user belongs. It is used to associate the
 * user's join time with a specific guild within the application or platform.
 */
function addUserJoinTime(userId: string, channelId: string, guildId: string | null) {
    // create a random number
    userJoinTimes.set(userId, { channelId, time: Date.now(), guildId });
}

/**
 * The function `removeUserJoinTime` removes the join time of a user identified by their user ID.
 * @param {string} userId - The `userId` parameter is a string that represents the unique identifier of
 * a user whose join time needs to be removed.
 */
function removeUserJoinTime(userId: string) {
    userJoinTimes.delete(userId);
}

// For every user, channelId and oldChannelId will differ when moving channel.
// Only for the local user, channelId and oldChannelId will be the same when moving channel,
// for some ungodly reason
let myLastChannelId: string | undefined;

// Allow user updates on discord first load
let runOneTime = true;

migratePluginToSettings(false, "CallTimer", "AllCallTimers", "allCallTimers");
migrateSettingsFromPlugin("CallTimer", "AllCallTimers", "showWithoutHover", "showRoleColor", "trackSelf", "showSeconds", "watchLargeGuilds");

function injectCSS() {
    if (document.getElementById("allCallTimers-css")) return;
    const style = document.createElement("style");
    style.id = "allCallTimers-css";
    style.textContent = fixCss;
    document.head.appendChild(style);
}

function removeCss() {
    const style = document.getElementById("allCallTimers-css");
    if (style) {
        style.remove();
    }
}

function useConnectedAt(channelId: string, userId?: string) {
    const connectedAt = useStateFromStores(
        [VoiceStateStore],
        () => VoiceStateStore.getVoiceStateForChannel(channelId, userId)?.connectedAt,
        [channelId, userId]
    );
    return connectedAt ? connectedAt * 1000 : null;
}

function ElapsedTime({ channelId, connectedAt }: { channelId: string; connectedAt: number | null; }) {
    const time = useTimer({ deps: [channelId] });
    const elapsed = connectedAt === null ? time : Math.max(0, Date.now() - connectedAt);
    return formatDuration(elapsed, settings.store.format === "human");
}

export default definePlugin({
    name: "CallTimer",
    description: () => t(plugin.callTimer.description),
    authors: [Devs.D3SOX, PcDevs.Max, PcDevs.MutanPlex],
    tags: ["voice", "utility"],
    settings,
    managedStyle: alignedChatInputFix,

    startTime: 0,
    interval: void 0 as NodeJS.Timeout | undefined,

    patches: [
        {
            find: "VOICE_PANEL}}",
            replacement: [
                {
                    match: /user:(\i).*?\.isEmbedded;(?=return 0!==(\i)\.length)/,
                    replace: "$&$2.push($self.renderTimer($1.id));",
                    predicate: () => !settings.store.showWithoutHover,
                },
                {
                    match: /#{intl::GUEST_NAME_SUFFIX}\)\]\}\):""(?=.*?userId:(\i\.\i))/,
                    replace: "$&,$self.renderTimer($1)",
                    predicate: () => settings.store.showWithoutHover,
                }
            ]
        },
        {
            find: '"voice_panel"',
            replacement: {
                match: /("RTCConnectionMenu".{0,300}?lineClamp:1,children:)(\i)(?=,|}\))/,
                replace: "$1[$2,$self.renderConnectionTimer({ channelId: this?.props?.channel?.id })]"
            }
        },
        // Show timer in VC member hover card
        {
            find: '"VoiceUserActivities"',
            predicate: () => settings.store.showInHoverCard,
            replacement: [
                {
                    // Show the hover card even when the user has no activities.
                    // if (useEffect(...), !hasHoverActions) return null; return React.createElement(HoverCard)
                    match: /!\i(?=\)return null;.{0,200}?stream:\i,streamActivity:)/,
                    replace: "false"
                },
                // Insert the hover timer into the children array of the hover card.
                {
                    match: /children:\[(?=.{0,50}?{stream:\i,streamActivity:)/,
                    replace: "$&$self.renderHoverTimer(arguments[0]),"
                }
            ]
        }
    ],

    flux: {
        VOICE_STATE_UPDATES({ voiceStates }: { voiceStates: VoiceState[]; }) {
            const myId = UserStore.getCurrentUser().id;

            for (const state of voiceStates) {
                const { userId, channelId, guildId } = state;
                const isMe = userId === myId;

                // check if the state does not actually has a `oldChannelId` property
                if (!("oldChannelId" in state) && !runOneTime && !settings.store.watchLargeGuilds) {
                    // batch update triggered. This is ignored because it
                    // is caused by opening a previously unopened guild
                    continue;
                }

                let { oldChannelId } = state;
                if (isMe && channelId !== myLastChannelId) {
                    oldChannelId = myLastChannelId;
                    myLastChannelId = channelId ?? undefined;
                }

                if (channelId !== oldChannelId) {
                    if (channelId) {
                        // move or join
                        addUserJoinTime(userId, channelId, guildId ?? null);
                    } else if (oldChannelId) {
                        // leave
                        removeUserJoinTime(userId);
                    }
                }
            }
            runOneTime = false;
        },
        PASSIVE_UPDATE_V1(passiveUpdate: PassiveUpdateState) {
            if (settings.store.watchLargeGuilds) {
                return;
            }

            const { voiceStates } = passiveUpdate;
            if (!voiceStates) {
                // if there are no users in a voice call
                return;
            }

            // find all users that have the same guildId and if that user is not in the voiceStates, remove them from the map
            const { guildId } = passiveUpdate;

            // check the guildId in the userJoinTimes map
            for (const [userId, data] of userJoinTimes) {
                if (data.guildId === guildId) {
                    // check if the user is in the voiceStates
                    const userInVoiceStates = voiceStates.find(state => state.userId === userId);
                    if (!userInVoiceStates) {
                        // remove the user from the map
                        removeUserJoinTime(userId);
                    }
                }
            }

            // since we were gifted this data let's use it to update our join times
            for (const state of voiceStates) {
                const { userId, channelId } = state;

                if (!channelId) {
                    // channelId is never undefined here
                    continue;
                }

                // check if the user is in the map
                if (userJoinTimes.has(userId)) {
                    // check if the user is in a channel
                    if (channelId !== userJoinTimes.get(userId)?.channelId) {
                        // update the user's join time
                        addUserJoinTime(userId, channelId, guildId);
                    }
                } else {
                    // user wasn't previously tracked, add the user to the map
                    addUserJoinTime(userId, channelId, guildId);
                }
            }
        },
    },

    subscribeToAllGuilds() {
        // we need to subscribe to all guilds' events because otherwise we would miss updates on large guilds
        const guilds = Object.values(GuildStore.getGuilds()).map(guild => guild.id);
        const subscriptions = guilds.reduce((acc, id) => ({ ...acc, [id]: { typing: true } }), {});
        FluxDispatcher.dispatch({ type: "GUILD_SUBSCRIPTIONS_FLUSH", subscriptions });
    },

    start() {
        if (settings.store.watchLargeGuilds) {
            this.subscribeToAllGuilds();
        }
        if (settings.store.fixUI) {
            injectCSS();
        }
    },

    stop() {
        if (settings.store.fixUI) {
            removeCss();
        }
    },

    renderTimer(userId: string) {
        // get the user join time from the users object
        const joinTime = userJoinTimes.get(userId);
        if (!joinTime?.time) {
            // join time is unknown
            return;
        }
        if (userId === UserStore.getCurrentUser().id && !settings.store.trackSelf) {
            // don't show for self
            return;
        }

        // role color everywhere plugin get user gradient color
        const colorStyle = settings.store.showRoleColor && joinTime.guildId ? roleColorEverywhere.getColorStyle(userId, joinTime.guildId) ?? {} : {};
        const colorClass = settings.store.showRoleColor ? roleColorEverywhere.getColorClass(userId, joinTime.guildId) : "";

        return (
            <ErrorBoundary>
                <Timer time={joinTime.time} defaultColorClassName={colorClass} defaultStyle={colorStyle} />
            </ErrorBoundary>
        );
    },

    renderConnectionTimer({ channelId }: { channelId: string | undefined; }) {
        return <ErrorBoundary noop>
            <this.ConnectionTimer channelId={channelId} />
        </ErrorBoundary>;
    },

    ConnectionTimer: ErrorBoundary.wrap((_: { channelId: string | undefined; }) => {
        const joinTime = userJoinTimes.get(UserStore.getCurrentUser().id)?.time;
        const time = useFixedTimer({ initialTime: joinTime });

        if (joinTime == null) return null;

        return (
            <p style={{ margin: 0, fontFamily: "var(--font-primary)" }}>
                {formatDurationMs(time, settings.store.format === "human")}
            </p>
        );
    }, { noop: true }),

    renderHoverTimer: ErrorBoundary.wrap(({ channel, user }: { channel: Channel; user: User; }) => {
        const connectedAt = useConnectedAt(channel.id, user.id);
        if (connectedAt === null) {
            return null;
        }

        return (
            <Paragraph className={cl("timer")}>
                {t(plugin.callTimer.text.inVoiceFor)} <ElapsedTime channelId={channel.id} connectedAt={connectedAt} />
            </Paragraph>
        );
    }, { noop: true }),
});

export function Timer({ time, defaultColorClassName, defaultStyle }: Readonly<{
    time: number;
    defaultColorClassName?: string;
    defaultStyle?: React.CSSProperties;
}>) {
    const durationMs = useFixedTimer({ initialTime: time });
    const formatted = formatDurationMs(durationMs, settings.store.format === "human", settings.store.showSeconds);
    // Don't override the passed defaultColorClassName if showRoleColor is enabled
    const finalColorClassName = settings.store.showRoleColor ? defaultColorClassName || "" : "";

    if (settings.store.showWithoutHover) {
        return <TimerText text={formatted} className={finalColorClassName} style={defaultStyle} />;
    } else {
        // show as a tooltip
        return (
            <Tooltip text={formatted}>
                {({ onMouseEnter, onMouseLeave }) => (
                    <div
                        onMouseEnter={onMouseEnter}
                        onMouseLeave={onMouseLeave}
                        role="tooltip"
                    >
                        <TimerIcon />
                    </div>
                )}
            </Tooltip>
        );
    }
}

export function TimerIcon({ height = 16, width = 16, className }: Readonly<{
    height?: number;
    width?: number;
    className?: string;
}>) {
    return (
        <svg
            viewBox="0 0 455 455"
            height={height}
            width={width}
            className={className}
            style={{ color: "var(--channels-default)" }}
        >
            <path fill="currentColor" d="M332.229,90.04l14.238-27.159l-26.57-13.93L305.67,76.087c-19.618-8.465-40.875-13.849-63.17-15.523V30h48.269V0H164.231v30
        H212.5v30.563c-22.295,1.674-43.553,7.059-63.171,15.523L135.103,48.95l-26.57,13.93l14.239,27.16
        C67.055,124.958,30,186.897,30,257.5C30,366.576,118.424,455,227.5,455S425,366.576,425,257.5
        C425,186.896,387.944,124.958,332.229,90.04z M355,272.5H212.5V130h30v112.5H355V272.5z"/>
        </svg>
    );
}
export function TimerText({ text, className, style }: Readonly<{ text: string; className: string; style?: React.CSSProperties; }>) {
    return <div className={`timeCounter ${className}`} style={{
        fontWeight: "bold",
        fontFamily: "monospace",
        fontSize: 11,
        lineHeight: "7px",
        ...style
    }}>{text}</div>;
}
