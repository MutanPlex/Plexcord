/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2026 Vendicated and contributors
 * Copyright (c) 2026 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { plugin, t } from "@api/i18n";
import { isPluginEnabled } from "@api/PluginManager";
import { definePluginSettings } from "@api/Settings";
import type { Channel, Message } from "@plexcord/discord-types";
import { ApplicationIntegrationType, MessageFlags } from "@plexcord/discord-types/enums";
import NoReplyMentionPlugin from "@plugins/noReplyMention";
import { Devs, PcDevs } from "@utils/constants";
import { copyWithToast, insertTextIntoChatInputBox } from "@utils/discord";
import { Logger } from "@utils/Logger";
import definePlugin, { makeRange, OptionType } from "@utils/types";
import { AuthenticationStore, Constants, EditMessageStore, FluxDispatcher, MessageActions, MessageTypeSets, PermissionsBits, PermissionStore, PinActions, RestAPI, showToast, WindowStore } from "@webpack/common";

import { AdditionalReactEmojisSetting, MAX_ADDITIONAL_REACT_EMOJIS, ReactEmojiSetting } from "./ReactEmojiSetting";

type Modifier = "NONE" | "SHIFT" | "CTRL" | "ALT" | "BACKSPACE" | "DELETE";
type ClickAction = "NONE" | "DELETE" | "COPY_LINK" | "COPY_ID" | "COPY_CONTENT" | "COPY_USER_ID" | "EDIT" | "REPLY" | "REACT" | "OPEN_THREAD" | "OPEN_TAB" | "EDIT_REPLY" | "QUOTE" | "PIN";

const logger = new Logger("MessageClickActions");
const ADDITIONAL_REACTION_DELAY_MS = 300; // discord seems to rate limit this for 300ms but that might not be constant

const actions: { label: () => string; value: ClickAction; }[] = [
    { label: () => t(plugin.messageClickActions.actions.none), value: "NONE" },
    { label: () => t(plugin.messageClickActions.actions.delete), value: "DELETE" },
    { label: () => t(plugin.messageClickActions.actions.copyLink), value: "COPY_LINK" },
    { label: () => t(plugin.messageClickActions.actions.copyID), value: "COPY_ID" },
    { label: () => t(plugin.messageClickActions.actions.copyContent), value: "COPY_CONTENT" },
    { label: () => t(plugin.messageClickActions.actions.copyUserID), value: "COPY_USER_ID" },
    { label: () => t(plugin.messageClickActions.actions.edit), value: "EDIT" },
    { label: () => t(plugin.messageClickActions.actions.reply), value: "REPLY" },
    { label: () => t(plugin.messageClickActions.actions.react), value: "REACT" },
    { label: () => t(plugin.messageClickActions.actions.openThread), value: "OPEN_THREAD" },
    { label: () => t(plugin.messageClickActions.actions.openTab), value: "OPEN_TAB" }
];

const doubleClickOwnActions: { label: () => string; value: ClickAction; }[] = [
    { label: () => t(plugin.messageClickActions.actions.none), value: "NONE" },
    { label: () => t(plugin.messageClickActions.actions.delete), value: "DELETE" },
    { label: () => t(plugin.messageClickActions.actions.reply), value: "REPLY" },
    { label: () => t(plugin.messageClickActions.actions.edit), value: "EDIT" },
    { label: () => t(plugin.messageClickActions.actions.quote), value: "QUOTE" },
    { label: () => t(plugin.messageClickActions.actions.copyContent), value: "COPY_CONTENT" },
    { label: () => t(plugin.messageClickActions.actions.copyLink), value: "COPY_LINK" },
    { label: () => t(plugin.messageClickActions.actions.copyID), value: "COPY_ID" },
    { label: () => t(plugin.messageClickActions.actions.copyUserID), value: "COPY_USER_ID" },
    { label: () => t(plugin.messageClickActions.actions.react), value: "REACT" },
    { label: () => t(plugin.messageClickActions.actions.pin), value: "PIN" }
];

const doubleClickOthersActions: { label: () => string; value: ClickAction; }[] = [
    { label: () => t(plugin.messageClickActions.actions.none), value: "NONE" },
    { label: () => t(plugin.messageClickActions.actions.delete), value: "DELETE" },
    { label: () => t(plugin.messageClickActions.actions.reply), value: "REPLY" },
    { label: () => t(plugin.messageClickActions.actions.quote), value: "QUOTE" },
    { label: () => t(plugin.messageClickActions.actions.copyContent), value: "COPY_CONTENT" },
    { label: () => t(plugin.messageClickActions.actions.copyLink), value: "COPY_LINK" },
    { label: () => t(plugin.messageClickActions.actions.copyID), value: "COPY_ID" },
    { label: () => t(plugin.messageClickActions.actions.copyUserID), value: "COPY_USER_ID" },
    { label: () => t(plugin.messageClickActions.actions.react), value: "REACT" },
    { label: () => t(plugin.messageClickActions.actions.pin), value: "PIN" }
];

const modifiers: { label: string; value: Modifier; }[] = [
    { label: t(plugin.messageClickActions.actions.none), value: "NONE" },
    { label: t(plugin.messageClickActions.text.shift), value: "SHIFT" },
    { label: t(plugin.messageClickActions.text.ctrl), value: "CTRL" },
    { label: t(plugin.messageClickActions.text.alt), value: "ALT" }
];

const singleClickModifiers: { label: string; value: Modifier; }[] = [
    { label: t(plugin.messageClickActions.text.backspace), value: "BACKSPACE" },
    { label: t(plugin.messageClickActions.actions.delete), value: "DELETE" },
    ...modifiers
];

const pressedModifiers = new Set<Modifier>();
const keydown = (e: KeyboardEvent) => {
    const mod = modifierFromKey(e);
    if (mod) pressedModifiers.add(mod);
    if (e.key === "Backspace") pressedModifiers.add("BACKSPACE");
    if (e.key === "Delete") pressedModifiers.add("DELETE");
};
const keyup = (e: KeyboardEvent) => {
    const mod = modifierFromKey(e);
    if (mod) pressedModifiers.delete(mod);
    if (e.key === "Backspace") pressedModifiers.delete("BACKSPACE");
    if (e.key === "Delete") pressedModifiers.delete("DELETE");
};
const focusChanged = () => {
    if (!WindowStore.isFocused()) {
        pressedModifiers.clear();
    }
};

let lastMouseDownTime = 0;
const onMouseDown = () => {
    const now = Date.now();

    // TODO: this logic is messy but it works so eh
    if (mouseDownCount >= 1 && now - lastMouseDownTime < settings.store.clickTimeout) {
        if (singleClickTimeout) {
            clearTimeout(singleClickTimeout);
            singleClickTimeout = null;
        }
        doubleClickDetected = true;
        secondMouseDownTime = now;
    }

    mouseDownCount++;
    lastMouseDownTime = now;
};

function modifierFromKey(e: KeyboardEvent): Modifier | null {
    if (e.key === "Shift") return "SHIFT";
    if (e.key === "Control") return "CTRL";
    if (e.key === "Alt") return "ALT";
    return null;
}

function isModifierPressed(modifier: Modifier): boolean {
    if (modifier === "NONE") return pressedModifiers.size === 0;
    return pressedModifiers.has(modifier);
}

let doubleClickTimeout: ReturnType<typeof setTimeout> | null = null;
let singleClickTimeout: ReturnType<typeof setTimeout> | null = null;
let pendingDoubleClickAction: (() => void) | null = null;
let doubleClickFired = false;

let mouseDownCount = 0;
let doubleClickDetected = false;
let secondMouseDownTime = 0;

export const settings = definePluginSettings({
    singleClickAction: {
        label: () => t(plugin.messageClickActions.option.singleClickAction.label),
        description: () => t(plugin.messageClickActions.option.singleClickAction.description),
        type: OptionType.SELECT,
        options: actions,
        default: "DELETE"
    },
    singleClickModifier: {
        label: () => t(plugin.messageClickActions.option.singleClickModifier.label),
        description: () => t(plugin.messageClickActions.option.singleClickModifier.description),
        type: OptionType.SELECT,
        options: singleClickModifiers,
        default: "BACKSPACE"
    },
    singleClickOthersAction: {
        label: () => t(plugin.messageClickActions.option.singleClickOthersAction.label),
        description: () => t(plugin.messageClickActions.option.singleClickOthersAction.description),
        type: OptionType.SELECT,
        options: actions,
        default: "DELETE"
    },
    singleClickOthersModifier: {
        label: () => t(plugin.messageClickActions.option.singleClickOthersModifier.label),
        description: () => t(plugin.messageClickActions.option.singleClickOthersModifier.description),
        type: OptionType.SELECT,
        options: singleClickModifiers,
        default: "BACKSPACE"
    },
    doubleClickAction: {
        label: () => t(plugin.messageClickActions.option.doubleClickAction.label),
        description: () => t(plugin.messageClickActions.option.doubleClickAction.description),
        type: OptionType.SELECT,
        options: doubleClickOwnActions,
        default: "EDIT"
    },
    doubleClickOthersAction: {
        label: () => t(plugin.messageClickActions.option.doubleClickOthersAction.label),
        description: () => t(plugin.messageClickActions.option.doubleClickOthersAction.description),
        type: OptionType.SELECT,
        options: doubleClickOthersActions,
        default: "REPLY"
    },
    doubleClickModifier: {
        label: () => t(plugin.messageClickActions.option.doubleClickModifier.label),
        description: () => t(plugin.messageClickActions.option.doubleClickModifier.description),
        type: OptionType.SELECT,
        options: modifiers,
        default: "NONE"
    },
    tripleClickAction: {
        label: () => t(plugin.messageClickActions.option.tripleClickAction.label),
        description: () => t(plugin.messageClickActions.option.tripleClickAction.description),
        type: OptionType.SELECT,
        options: actions,
        default: "REACT"
    },
    tripleClickModifier: {
        label: () => t(plugin.messageClickActions.option.tripleClickModifier.label),
        description: () => t(plugin.messageClickActions.option.tripleClickModifier.description),
        type: OptionType.SELECT,
        options: modifiers,
        default: "NONE"
    },
    reactEmoji: {
        label: () => t(plugin.messageClickActions.option.reactEmoji.label),
        description: () => t(plugin.messageClickActions.option.reactEmoji.description),
        type: OptionType.STRING,
        component: ReactEmojiSetting,
        default: "💀"
    },
    addAdditionalReacts: {
        label: () => t(plugin.messageClickActions.option.addAdditionalReacts.label),
        description: () => t(plugin.messageClickActions.option.addAdditionalReacts.description),
        type: OptionType.BOOLEAN,
        default: false
    },
    additionalReactEmojis: {
        label: () => t(plugin.messageClickActions.option.additionalReactEmojis.label),
        description: () => t(plugin.messageClickActions.option.additionalReactEmojis.description, { count: MAX_ADDITIONAL_REACT_EMOJIS }),
        type: OptionType.COMPONENT,
        component: AdditionalReactEmojisSetting,
        get hidden() {
            return !settings.store.addAdditionalReacts;
        },
        default: ""
    },
    disableInDms: {
        label: () => t(plugin.messageClickActions.option.disableInDms.label),
        description: () => t(plugin.messageClickActions.option.disableInDms.description),
        type: OptionType.BOOLEAN,
        default: false
    },
    disableInSystemDms: {
        label: () => t(plugin.messageClickActions.option.disableInSystemDms.label),
        description: () => t(plugin.messageClickActions.option.disableInSystemDms.description),
        type: OptionType.BOOLEAN,
        default: true
    },
    clickTimeout: {
        label: () => t(plugin.messageClickActions.option.clickTimeout.label),
        description: () => t(plugin.messageClickActions.option.clickTimeout.description),
        type: OptionType.NUMBER,
        default: 300
    },
    doubleClickHoldThreshold: {
        label: () => t(plugin.messageClickActions.option.doubleClickHoldThreshold.label),
        description: () => t(plugin.messageClickActions.option.doubleClickHoldThreshold.description),
        type: OptionType.NUMBER,
        markers: makeRange(50, 500, 50),
        default: 150
    },
    deferDoubleClickForTriple: {
        label: () => t(plugin.messageClickActions.option.deferDoubleClickForTriple.label),
        description: () => t(plugin.messageClickActions.option.deferDoubleClickForTriple.description),
        type: OptionType.BOOLEAN,
        default: false
    },
    selectionHoldTimeout: {
        label: () => t(plugin.messageClickActions.option.selectionHoldTimeout.label),
        description: () => t(plugin.messageClickActions.option.selectionHoldTimeout.description),
        type: OptionType.NUMBER,
        default: 300
    },
    quoteWithReply: {
        label: () => t(plugin.messageClickActions.option.quoteWithReply.label),
        description: () => t(plugin.messageClickActions.option.quoteWithReply.description),
        type: OptionType.BOOLEAN,
        default: true
    },
    useSelectionForQuote: {
        label: () => t(plugin.messageClickActions.option.useSelectionForQuote.label),
        description: () => t(plugin.messageClickActions.option.useSelectionForQuote.description),
        type: OptionType.BOOLEAN,
        default: false
    }
});

function showWarning(message: string) {
    showToast({
        text: message,
        variant: "critical",
        duration: 3000
    });
}

function clearClickTimeouts() {
    if (doubleClickTimeout) {
        clearTimeout(doubleClickTimeout);
        doubleClickTimeout = null;
    }
    if (singleClickTimeout) {
        clearTimeout(singleClickTimeout);
        singleClickTimeout = null;
    }
}

function resetClickState() {
    mouseDownCount = 0;
    doubleClickDetected = false;
    secondMouseDownTime = 0;
}

function normalizeEmoji(emoji: string): string | null {
    const trimmed = emoji.trim();
    if (!trimmed) return null;

    const customMatch = trimmed.match(/^(?:<(?:(a):)?|:)?([\w-]+?)(?:~\d+)?:([0-9]+)>?$/);
    if (customMatch) {
        return `${customMatch[2]}:${customMatch[3]}`;
    }

    return trimmed;
}

function getConfiguredReactionEmojis() {
    const baseEmoji = normalizeEmoji(settings.store.reactEmoji);
    const configured = [baseEmoji];

    if (settings.store.addAdditionalReacts) {
        const extra = settings.store.additionalReactEmojis
            .split(/[\n,]/g)
            .map(normalizeEmoji)
            .filter((emoji): emoji is string => Boolean(emoji))
            .slice(0, MAX_ADDITIONAL_REACT_EMOJIS);
        configured.push(...extra);
    }

    return Array.from(new Set(configured.filter((emoji): emoji is string => Boolean(emoji))));
}

const canSend = (channel: Channel) =>
    !channel.guild_id || PermissionStore.can(PermissionsBits.SEND_MESSAGES, channel);

const canDelete = (msg: Message, channel: Channel) => {
    const myId = AuthenticationStore.getId();
    return msg.author.id === myId ||
        PermissionStore.can(PermissionsBits.MANAGE_MESSAGES, channel) ||
        msg.interactionMetadata?.authorizing_integration_owners?.[ApplicationIntegrationType.USER_INSTALL] === myId;
};

const canReply = (msg: Message) =>
    MessageTypeSets.REPLYABLE.has(msg.type) && !msg.hasFlag(MessageFlags.EPHEMERAL);

async function toggleReaction(channelId: string, messageId: string, emoji: string, channel: Channel, msg: Message) {
    const emojiParam = normalizeEmoji(emoji);
    if (!emojiParam) return;

    if (channel.guild_id && (!PermissionStore.can(PermissionsBits.ADD_REACTIONS, channel) || !PermissionStore.can(PermissionsBits.READ_MESSAGE_HISTORY, channel))) {
        showWarning(t(plugin.messageClickActions.missingPermissions.react));
        return;
    }

    const hasReacted = msg.reactions?.some(r => {
        const reactionEmoji = r.emoji.id
            ? `${r.emoji.name}:${r.emoji.id}`
            : r.emoji.name;
        return r.me && reactionEmoji === emojiParam;
    });

    try {
        if (hasReacted) {
            await RestAPI.del({
                url: Constants.Endpoints.REACTION(channelId, messageId, emojiParam, "@me")
            });
        } else {
            await RestAPI.put({
                url: Constants.Endpoints.REACTION(channelId, messageId, emojiParam, "@me")
            });
        }
    } catch (e) {
        logger.error("Failed to toggle reaction:", e);
    }
}

async function addReaction(channelId: string, messageId: string, emoji: string, channel: Channel) {
    const emojiParam = normalizeEmoji(emoji);
    if (!emojiParam) return;

    if (channel.guild_id && (!PermissionStore.can(PermissionsBits.ADD_REACTIONS, channel) || !PermissionStore.can(PermissionsBits.READ_MESSAGE_HISTORY, channel))) {
        showWarning(t(plugin.messageClickActions.toast.cannotReact));
        return;
    }

    try {
        await RestAPI.put({
            url: Constants.Endpoints.REACTION(channelId, messageId, emojiParam, "@me")
        });
    } catch (e) {
        logger.error("Failed to add reaction:", e);
    }
}

async function reactWithConfiguredEmojis(channel: Channel, msg: Message) {
    const [primaryEmoji, ...additionalEmojis] = getConfiguredReactionEmojis();
    if (!primaryEmoji) return;

    await toggleReaction(channel.id, msg.id, primaryEmoji, channel, msg);

    for (const emoji of additionalEmojis) {
        await new Promise<void>(resolve => setTimeout(resolve, ADDITIONAL_REACTION_DELAY_MS));
        await addReaction(channel.id, msg.id, emoji, channel);
    }
}

function getMessageLink(msg: Message, channel: Channel) {
    const guildId = channel.guild_id ?? "@me";
    return `${window.location.origin}/channels/${guildId}/${channel.id}/${msg.id}`;
}

function copyLink(msg: Message, channel: Channel) {
    copyWithToast(getMessageLink(msg, channel), t(plugin.messageClickActions.toast.linkCopied));
}

function togglePin(channel: Channel, msg: Message) {
    if (!PermissionStore.can(PermissionsBits.MANAGE_MESSAGES, channel)) {
        showWarning(t(plugin.messageClickActions.missingPermissions.pin));
        return;
    }

    if (msg.pinned) {
        PinActions.unpinMessage(channel, msg.id);
    } else {
        PinActions.pinMessage(channel, msg.id);
    }
}

function quoteMessage(channel: Channel, msg: Message, isShiftPress: boolean) {
    if (!canReply(msg)) {
        showWarning(t(plugin.messageClickActions.cannotQuote));
        return;
    }

    let { content } = msg;
    if (settings.store.useSelectionForQuote) {
        const selection = window.getSelection()?.toString().trim();
        if (selection && msg.content?.includes(selection)) {
            content = selection;
        }
    }
    if (!content) return;

    const quoteText = content.split("\n").map(line => `> ${line}`).join("\n") + "\n";

    insertTextIntoChatInputBox(quoteText);

    if (settings.store.quoteWithReply) {
        FluxDispatcher.dispatch({
            type: "CREATE_PENDING_REPLY",
            channel,
            message: msg,
            shouldMention: isPluginEnabled(NoReplyMentionPlugin.name)
                ? NoReplyMentionPlugin.shouldMention(msg, isShiftPress)
                : false,
            showMentionToggle: isPluginEnabled(NoReplyMentionPlugin.name)
                ? NoReplyMentionPlugin.showMentionToggle(!channel.isPrivate?.(), channel, msg)
                : !channel.isPrivate?.()
        });
    }
}

function openInNewTab(msg: Message, channel: Channel) {
    PlexcordNative.native.openExternal(getMessageLink(msg, channel));
}

function openInThread(msg: Message, channel: Channel) {
    FluxDispatcher.dispatch({
        type: "OPEN_THREAD_FLOW_MODAL",
        channelId: channel.id,
        messageId: msg.id
    });
}

async function executeAction(
    action: ClickAction,
    msg: Message,
    channel: Channel,
    event: MouseEvent,
    triggerModifier: Modifier = "NONE"
) {
    const myId = AuthenticationStore.getId();
    const isMe = msg.author.id === myId;

    switch (action) {
        case "DELETE":
            if (!canDelete(msg, channel)) return;

            if (msg.deleted) {
                FluxDispatcher.dispatch({
                    type: "MESSAGE_DELETE",
                    channelId: channel.id,
                    id: msg.id,
                    mlDeleted: true
                });
            } else {
                MessageActions.deleteMessage(channel.id, msg.id);
            }
            event.preventDefault();
            break;

        case "COPY_LINK":
            copyLink(msg, channel);
            event.preventDefault();
            break;

        case "COPY_ID":
            copyWithToast(msg.id, t(plugin.messageClickActions.copy.messageId));
            event.preventDefault();
            break;

        case "COPY_CONTENT":
            copyWithToast(msg.content || "", t(plugin.messageClickActions.copy.messageContent));
            event.preventDefault();
            break;

        case "COPY_USER_ID":
            copyWithToast(msg.author.id, t(plugin.messageClickActions.copy.userId));
            event.preventDefault();
            break;

        case "EDIT":
            if (!isMe) return;
            if (EditMessageStore.isEditing(channel.id, msg.id) || msg.state !== "SENT") return;
            MessageActions.startEditMessage(channel.id, msg.id, msg.content);
            event.preventDefault();
            break;

        case "REPLY":
            if (!canReply(msg)) return;
            if (!canSend(channel)) return;

            const isShiftPress = event.shiftKey && triggerModifier !== "SHIFT";
            const shouldMention = isPluginEnabled(NoReplyMentionPlugin.name)
                ? NoReplyMentionPlugin.shouldMention(msg, isShiftPress)
                : !isShiftPress;

            FluxDispatcher.dispatch({
                type: "CREATE_PENDING_REPLY",
                channel,
                message: msg,
                shouldMention,
                showMentionToggle: isPluginEnabled(NoReplyMentionPlugin.name)
                    ? NoReplyMentionPlugin.showMentionToggle(channel.guild_id !== null, channel, msg)
                    : channel.guild_id !== null
            });
            event.preventDefault();
            break;

        case "EDIT_REPLY":
            if (isMe) {
                if (EditMessageStore.isEditing(channel.id, msg.id) || msg.state !== "SENT") return;
                MessageActions.startEditMessage(channel.id, msg.id, msg.content);
            } else {
                if (!canReply(msg)) return;
                if (!canSend(channel)) return;

                const shouldMentionReply = isPluginEnabled(NoReplyMentionPlugin.name)
                    ? NoReplyMentionPlugin.shouldMention(msg, false)
                    : true;

                FluxDispatcher.dispatch({
                    type: "CREATE_PENDING_REPLY",
                    channel,
                    message: msg,
                    shouldMention: shouldMentionReply,
                    showMentionToggle: isPluginEnabled(NoReplyMentionPlugin.name)
                        ? NoReplyMentionPlugin.showMentionToggle(channel.guild_id !== null, channel, msg)
                        : channel.guild_id !== null
                });
            }
            event.preventDefault();
            break;

        case "QUOTE":
            quoteMessage(channel, msg, event.shiftKey && triggerModifier !== "SHIFT");
            event.preventDefault();
            break;

        case "PIN":
            togglePin(channel, msg);
            event.preventDefault();
            break;

        case "REACT":
            await reactWithConfiguredEmojis(channel, msg);
            event.preventDefault();
            break;

        case "OPEN_THREAD":
            openInThread(msg, channel);
            event.preventDefault();
            break;

        case "OPEN_TAB":
            openInNewTab(msg, channel);
            event.preventDefault();
            break;

        case "NONE":
            break;
    }
}

export default definePlugin({
    name: "MessageClickActions",
    description: () => t(plugin.messageClickActions.description),
    authors: [Devs.Ven, PcDevs.keircn, PcDevs.omaw, PcDevs.MutanPlex],
    tags: ["chat", "shortcuts", "utility"],

    settings,

    start() {
        document.addEventListener("keydown", keydown);
        document.addEventListener("keyup", keyup);
        document.addEventListener("mousedown", onMouseDown);
        WindowStore.addChangeListener(focusChanged);
    },

    stop() {
        document.removeEventListener("keydown", keydown);
        document.removeEventListener("keyup", keyup);
        document.removeEventListener("mousedown", onMouseDown);
        WindowStore.removeChangeListener(focusChanged);

        clearClickTimeouts();
        pendingDoubleClickAction = null;
        resetClickState();
    },

    onMessageClick(msg, channel, event) {
        let target = event.target as HTMLElement;
        if (target.nodeType === Node.TEXT_NODE) target = target.parentElement as HTMLElement;

        const myId = AuthenticationStore.getId();
        const isMe = msg.author.id === myId;
        const isDM = channel.isDM();
        const isSystemDM = channel.isSystemDM();

        if ((settings.store.disableInDms && isDM) || (settings.store.disableInSystemDms && isSystemDM)) return;

        const singleClickAction = isMe
            ? (settings.store.singleClickAction as ClickAction)
            : (settings.store.singleClickOthersAction as ClickAction);
        const doubleClickAction = isMe
            ? (settings.store.doubleClickAction as ClickAction)
            : (settings.store.doubleClickOthersAction as ClickAction);
        const tripleClickAction = settings.store.tripleClickAction as ClickAction;

        const singleClickModifier = isMe
            ? (settings.store.singleClickModifier as Modifier)
            : (settings.store.singleClickOthersModifier as Modifier);
        const doubleClickModifier = settings.store.doubleClickModifier as Modifier;
        const tripleClickModifier = settings.store.tripleClickModifier as Modifier;

        const isSingleClick = event.detail === 1 && event.button === 0;
        const isDoubleClick = event.detail === 2;
        const isTripleClick = event.detail === 3;

        if (Date.now() - lastMouseDownTime > settings.store.selectionHoldTimeout) {
            pressedModifiers.clear();
            resetClickState();
            return;
        }

        if (singleClickTimeout) {
            clearTimeout(singleClickTimeout);
            singleClickTimeout = null;
        }

        if (isTripleClick) {
            if (!settings.store.deferDoubleClickForTriple) {
                resetClickState();
                return;
            }
            if (doubleClickTimeout) {
                clearTimeout(doubleClickTimeout);
                doubleClickTimeout = null;
                pendingDoubleClickAction = null;
            }

            if (isModifierPressed(tripleClickModifier) && tripleClickAction !== "NONE") {
                executeAction(tripleClickAction, msg, channel, event, tripleClickModifier);
                pressedModifiers.clear();
            }
            doubleClickFired = false;
            resetClickState();
            return;
        }

        const canDoubleClick = (isModifierPressed(doubleClickModifier) || doubleClickModifier === "NONE") && doubleClickAction !== "NONE";
        const canTripleClick =
            settings.store.deferDoubleClickForTriple &&
            isModifierPressed(tripleClickModifier) &&
            tripleClickAction !== "NONE";
        const shouldDeferDoubleClick =
            canDoubleClick &&
            canTripleClick &&
            doubleClickModifier === tripleClickModifier;

        if (isDoubleClick) {
            doubleClickFired = true;

            if (singleClickTimeout) {
                clearTimeout(singleClickTimeout);
                singleClickTimeout = null;
            }

            const isQuickDoubleClick = !doubleClickDetected || (Date.now() - secondMouseDownTime < settings.store.doubleClickHoldThreshold);
            const executeDoubleClick = () => {
                if (!canSend(channel)) return;
                if (msg.deleted === true) return;
                if (canDoubleClick && isQuickDoubleClick) {
                    executeAction(doubleClickAction, msg, channel, event, doubleClickModifier);
                    pressedModifiers.clear();
                }
            };

            if (shouldDeferDoubleClick) {
                if (doubleClickTimeout) {
                    clearTimeout(doubleClickTimeout);
                }
                pendingDoubleClickAction = executeDoubleClick;
                doubleClickTimeout = setTimeout(() => {
                    pendingDoubleClickAction?.();
                    pendingDoubleClickAction = null;
                    doubleClickTimeout = null;
                }, settings.store.clickTimeout);
            } else {
                executeDoubleClick();
            }

            if (isQuickDoubleClick) {
                event.preventDefault();
            }

            resetClickState();
            return;
        }

        if (isSingleClick) {
            doubleClickFired = false;

            const executeSingleClick = () => {
                if (!doubleClickFired && !doubleClickDetected && isModifierPressed(singleClickModifier) && singleClickAction !== "NONE") {
                    executeAction(singleClickAction, msg, channel, event, singleClickModifier);
                    pressedModifiers.clear();
                }
                resetClickState();
            };

            const canDoubleClickWithCurrentModifier =
                doubleClickAction !== "NONE" &&
                (doubleClickModifier === "NONE" || isModifierPressed(doubleClickModifier));
            if (canDoubleClickWithCurrentModifier && singleClickModifier === "NONE") {
                singleClickTimeout = setTimeout(() => {
                    executeSingleClick();
                    singleClickTimeout = null;
                }, settings.store.clickTimeout);
            } else {
                executeSingleClick();
            }
        }
    },
});
