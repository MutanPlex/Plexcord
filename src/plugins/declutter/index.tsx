/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2026 Vendicated and contributors
 * Copyright (c) 2026 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./style.css";

import { plugin, t } from "@api/i18n";
import { isPluginEnabled } from "@api/PluginManager";
import { definePluginSettings, migratePluginSetting } from "@api/Settings";
import { Divider } from "@components/Divider";
import { Heading } from "@components/Heading";
import { Notice } from "@components/Notice";
import decor from "@plugins/decor";
import { classNameFactory, Devs, PcDevs } from "@utils/index";
import definePlugin, { OptionType } from "@utils/types";

migratePluginSetting("Declutter", "removeShopAboveDms", "removeShopAboveDM");
migratePluginSetting("Declutter", "removeQuestsAboveDms", "removeQuestsAboveDM");

const cl = classNameFactory("pc-declutter");

export const settings = definePluginSettings({
    userProfileHeader: {
        label: () => t(plugin.declutter.option.userProfileHeader.label),
        type: OptionType.COMPONENT,
        component: () => SectionSeparator(t(plugin.declutter.option.userProfileHeader.label)),
    },
    removeAvatarDecoration: {
        label: () => t(plugin.declutter.option.removeAvatarDecoration.label),
        description: () => t(plugin.declutter.option.removeAvatarDecoration.description),
        type: OptionType.BOOLEAN,
        default: false,
        disabled: () => isPluginEnabled("Decor"),
        restartNeeded: true,
    },
    removeNameplate: {
        label: () => t(plugin.declutter.option.removeNameplate.label),
        description: () => t(plugin.declutter.option.removeNameplate.description),
        type: OptionType.BOOLEAN,
        default: true,
        restartNeeded: true,
    },
    removeProfileEffect: {
        label: () => t(plugin.declutter.option.removeProfileEffect.label),
        description: () => t(plugin.declutter.option.removeProfileEffect.description),
        type: OptionType.BOOLEAN,
        default: true,
        restartNeeded: true,
    },
    removeProfileFrame: {
        label: () => t(plugin.declutter.option.removeProfileFrame.label),
        type: OptionType.BOOLEAN,
        description: () => t(plugin.declutter.option.removeProfileFrame.description),
        default: true,
        restartNeeded: true,
    },
    removeClanTag: {
        label: () => t(plugin.declutter.option.removeClanTag.label),
        description: () => t(plugin.declutter.option.removeClanTag.description),
        type: OptionType.BOOLEAN,
        default: true,
        restartNeeded: true,
    },
    removeDisplayNameStyles: {
        label: () => t(plugin.declutter.option.removeDisplayNameStyles.label),
        type: OptionType.BOOLEAN,
        description: () => t(plugin.declutter.option.removeDisplayNameStyles.description),
        default: true,
        restartNeeded: true,
    },
    alwaysShowUsername: {
        label: () => t(plugin.declutter.option.alwaysShowUsername.label),
        description: () => t(plugin.declutter.option.alwaysShowUsername.description),
        type: OptionType.BOOLEAN,
        default: true,
        restartNeeded: true,
    },
    accessibilityNotice: {
        label: () => t(plugin.declutter.option.accessibilityNotice.label),
        type: OptionType.COMPONENT,
        component: () => (
            <Notice.Info className={cl("accessibility-notice")}>
                {t(plugin.declutter.text.discordAlreadyHasA)}
                {t(plugin.declutter.text.accessibilitySettings)}
            </Notice.Info>
        ),
    },
    friendsListHeader: {
        type: OptionType.COMPONENT,
        component: () => SectionSeparator(t(plugin.declutter.option.friendsListHeader.label)),
    },
    removeShopAboveDms: {
        label: () => t(plugin.declutter.option.removeShopAboveDM.label),
        description: () => t(plugin.declutter.option.removeShopAboveDM.description),
        type: OptionType.BOOLEAN,
        default: true,
        restartNeeded: true,
    },
    removeQuestsAboveDms: {
        label: () => t(plugin.declutter.option.removeQuestsAboveDM.label),
        description: () => t(plugin.declutter.option.removeQuestsAboveDM.description),
        type: OptionType.BOOLEAN,
        default: false,
        restartNeeded: true,
    },
    removeLibraryAboveDms: {
        label: () => t(plugin.declutter.option.removeLibraryAboveDms.label),
        type: OptionType.BOOLEAN,
        description: () => t(plugin.declutter.option.removeLibraryAboveDms.description),
        default: false,
        restartNeeded: true,
    },
    removeFamilyCenterAboveDms: {
        label: () => t(plugin.declutter.option.removeFamilyCenterAboveDms.label),
        type: OptionType.BOOLEAN,
        description: () => t(plugin.declutter.option.removeFamilyCenterAboveDms.description),
        default: false,
        restartNeeded: true,
    },
    miscHeader: {
        type: OptionType.COMPONENT,
        component: () => SectionSeparator(t(plugin.declutter.option.miscHeader.label)),
    },
    removeServerBoostInfo: {
        label: () => t(plugin.declutter.option.removeServerBoostInfo.label),
        description: () => t(plugin.declutter.option.removeServerBoostInfo.description),
        type: OptionType.BOOLEAN,
        default: true,
        restartNeeded: true,
    },
    removeBillingSettings: {
        label: () => t(plugin.declutter.option.removeBillingSettings.label),
        description: () => t(plugin.declutter.option.removeBillingSettings.description),
        type: OptionType.BOOLEAN,
        default: false,
        restartNeeded: true,
    },
    removeGiftButton: {
        label: () => t(plugin.declutter.option.removeGiftButton.label),
        description: () => t(plugin.declutter.option.removeGiftButton.description),
        type: OptionType.BOOLEAN,
        default: true,
        restartNeeded: true,
    },
    removeUnavailableEmojiPicker: {
        label: () => t(plugin.declutter.option.removeUnavailableEmojiPicker.label),
        description: () => t(plugin.declutter.option.removeUnavailableEmojiPicker.description),
        type: OptionType.BOOLEAN,
        default: true,
        restartNeeded: true,
    },
    removeAudioMenus: {
        label: () => t(plugin.declutter.option.removeAudioMenus.label),
        description: () => t(plugin.declutter.option.removeAudioMenus.description),
        type: OptionType.BOOLEAN,
        default: true,
        restartNeeded: true,
    },
    removeButtonTooltips: {
        label: () => t(plugin.declutter.option.removeButtonTooltips.label),
        description: () => t(plugin.declutter.option.removeButtonTooltips.description),
        type: OptionType.BOOLEAN,
        default: false,
        restartNeeded: true,
    },
    removeAccountPopoutBadges: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.declutter.option.removeAccountPopoutBadges.label),
        description: () => t(plugin.declutter.option.removeAccountPopoutBadges.description),
        default: false,
        restartNeeded: true,
    },
    removeAccountPopoutOrbs: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.declutter.option.removeAccountPopoutOrbs.label),
        description: () => t(plugin.declutter.option.removeAccountPopoutOrbs.description),
        default: false,
        restartNeeded: true,
    },
    removeInvisibleWarning: {
        type: OptionType.BOOLEAN,
        label: () => t(plugin.declutter.option.removeInvisibleWarning.label),
        description: () => t(plugin.declutter.option.removeInvisibleWarning.description),
        default: false,
        restartNeeded: true,
    },
});

function SectionSeparator(title: string) {
    return (
        <div className={cl("section-separator")}>
            <Divider />
            <Heading tag="h3" className={cl("section-title")}>
                {title}
            </Heading>
        </div>
    );
}

export default definePlugin({
    name: "Declutter",
    description: () => t(plugin.declutter.description),
    tags: ["appearance", "customisation", "accessibility"],
    authors: [PcDevs.Leon135, Devs.prism, Devs.Kyuuhachi, Devs.SomeAspy],
    start() {
        if (isPluginEnabled("Decor") && settings.store.removeAvatarDecoration)
            settings.store.removeAvatarDecoration = false;

    },
    settings,
    patches: [
        {
            // Profile frame
            find: "skuId,layers:null!=",
            replacement: {
                match: /(?=0!==\i.length&&\i\?\(0,)/,
                replace: "null&&",
            },
            predicate: () => settings.store.removeProfileFrame,
        },
        {
            // Avatar decoration
            find: "isAvatarDecorationAnimating:",
            replacement: {
                match: /(?<=\{avatarDecoration:.{0,40}?)(void 0!==\i\?\i:)\i/,
                replace: "$1null",
            },
            predicate: () => settings.store.removeAvatarDecoration && !isPluginEnabled(decor.name),
        },
        {
            // Avatar decoration on dms list
            find: "showCommunicationDisabledStyles",
            replacement: {
                match: /null==\i\|\|\i\?null:\(0,\i\.jsxs?\)\("img",\{className:\i\.\i,src:\i,alt:" ","aria-hidden":!0\}\)/,
                replace: "null",
            },
            predicate: () => settings.store.removeAvatarDecoration && !isPluginEnabled(decor.name),
        },
        // User Area
        {
            find: "#{intl::USER_PROFILE_ACCOUNT_POPOUT_BUTTON_A11Y_LABEL}",
            replacement: [
                {
                    match: /((\i)=\i\?\.avatarDecoration,\i=)\(0,\i\.\i\)\(\2\)/,
                    replace: "$1null",
                    predicate: () =>
                        settings.store.removeAvatarDecoration && !isPluginEnabled(decor.name),
                },
                {
                    match: /(iconForeground:null!=\i\?\i\.\i:void 0,nameplate:)\i/g,
                    replace: "$1null",
                    predicate: () => settings.store.removeNameplate,
                },
                {
                    match: /let(?: \i,\i,)?\{ref:\i,speaking:\i,playingSoundboard:\i,voiceDb:/,
                    replace: "arguments[0].nameplate=null;$&",
                    predicate: () => settings.store.removeNameplate,
                },
            ],
        },
        {
            // Nameplate
            find: ".MINI_PREVIEW,[",
            replacement: {
                match: /(?<=useReducedMotion\),.{0,50})useRef\(null==\i\);/,
                replace:
                    '$&if(arguments[0].placement!=="preview"&&arguments[0].placement!=="mini_preview")return null;',
            },
            predicate: () => settings.store.removeNameplate,
        },
        {
            // Nameplate palette
            find: ',darkBackground:"",lightBackground:""',
            replacement: {
                match: /(?<=lightBackground:""\},.{0,5},\i:)\i/,
                replace: "{}",
            },
            predicate: () => settings.store.removeNameplate,
        },
        {
            // Profile banner animation effect
            find: "bannerAdjustment,isHovering",
            replacement: {
                match: /\i=function\((\i)\)\{(?=.{0,50}\.useReducedMotion\))/,
                replace: "$&if(!$1.shopPreview)return null;",
            },
            predicate: () => settings.store.removeProfileEffect,
        },
        {
            // Clan tag
            find: ".GuildFeatures.GUILD_TAGS)",
            replacement: {
                match: /return null!=\i&&null!=\i&&!\i\}/,
                replace: "return false}",
            },
            predicate: () => settings.store.removeClanTag,
        },
        {
            // Display name styles in member list
            find: "#{intl::GUILD_OWNER}),children:",
            replacement: [
                {
                    match: /(\i)=\(0,\i\.\i\)\(\{userId:\i\?\.id,guildId:\i\}\)/,
                    replace: "$1=null",
                },
                {
                    match: /animateRoleGradient:\i/,
                    replace: "animateRoleGradient:false",
                },
                {
                    match: /colorStrings:\i,/,
                    replace: "",
                },
            ],
            predicate: () => settings.store.removeDisplayNameStyles,
        },
        {
            // Always show username
            find: "#{intl::USER_PROFILE_ACCOUNT_POPOUT_BUTTON_A11Y_LABEL}",
            replacement: {
                match: /hoverText:(\i),forceHover:\i,children:/g,
                replace: "hoverText:$1,forceHover:!0,children:",
            },
            predicate: () => settings.store.alwaysShowUsername,
        },
        {
            // Account popout
            find: "#{intl::L99HQm::raw}",
            replacement: [
                {
                    match: /(?=(?:\i&&)?\(0,\i\.jsxs?\)\(\i,\{action:"PRESS_VIEW_BADGES")/,
                    replace: "false&&",
                    predicate: () => settings.store.removeAccountPopoutBadges,
                },
                {
                    match: /(?=\i&&\(0,\i\.jsxs?\)\(\i,\{popoutContainerRef:\i,scrollerRef:)/,
                    replace: "false&&",
                    predicate: () => settings.store.removeAccountPopoutOrbs,
                },
                {
                    match: /(?=\i\.length>0&&\i&&\(0,\i\.jsxs?\)\(\i\.\i,\{text:\i\.intl\.string\(\i\.t#{intl::L99HQm::raw}\))/,
                    replace: "false&&",
                    predicate: () => settings.store.removeInvisibleWarning,
                },
            ],
        },
        {
            // Button tooltips in user area
            find: '"MicrophoneButton"',
            replacement: [
                {
                    // Button tooltips
                    match: /:\{tooltipText:\i\};/,
                    replace: ":{tooltipText:void 0};",
                    predicate: () => settings.store.removeButtonTooltips,
                },
                {
                    // Audio menus
                    match: /(?<=#{intl::MUTE}\),)className:\i\.\i,/,
                    replace: "",
                    predicate: () => settings.store.removeAudioMenus,
                },
                {
                    // Audio menus
                    match: /,\(0,\i\.jsxs?\)\(\i\.\i,\{.{0,600}#{intl::ACCOUNT_INPUT_OPTIONS}\)\}\)(?=\])/,
                    replace: "",
                    predicate: () => settings.store.removeAudioMenus,
                },
            ],
        },
        {
            // Button tooltips in right click audio settings
            find: "#{intl::f+DDY/::raw},{outputDeviceName",
            replacement: [
                {
                    // Button tooltips
                    match: /(?<=role:"switch",)tooltipText:\i\}/,
                    replace: "tooltipText:void 0}",
                    predicate: () => settings.store.removeButtonTooltips,
                },
                {
                    // Audio menus
                    match: /(?<=#{intl::DEAFEN}\),)className:\i\.\i,/,
                    replace: "",
                    predicate: () => settings.store.removeAudioMenus,
                },
                {
                    // Audio menus
                    match: /,\(0,\i\.jsxs?\)\(\i\.\i,\{.{0,650}#{intl::ACCOUNT_OUTPUT_OPTIONS}\)\}\)(?=\])/,
                    replace: "",
                    predicate: () => settings.store.removeAudioMenus,
                },
            ],
        },
        {
            // ? Another button tooltips
            find: "#{intl::USER_SETTINGS_WITH_BUILD_OVERRIDE}",
            replacement: {
                // Canary has a ternary followed by tooltipShouldShow, stable a plain variable
                match: /tooltipText:\i(?:\?\i:\i)?(?=,tooltip(?:ShouldShow:|PositionKey))/,
                replace: "tooltipText:void 0",
            },
            predicate: () => settings.store.removeButtonTooltips,
        },
        {
            // Above DMs section
            find: 'tutorialId:"direct-messages"',
            replacement: [
                {
                    match: /"nitro-tab-group"\)/,
                    replace: "$&&&undefined",
                    predicate: () => settings.store.removeShopAboveDms,
                },
                {
                    match: /NAVIGATION_LINK\}\}\},"discord-shop"\)/,
                    replace: "$&&&undefined",
                    predicate: () => settings.store.removeShopAboveDms,
                },
                {
                    match: /\.QUEST_HOME\)\},"quests"\)/,
                    replace: "$&&&undefined",
                    predicate: () => settings.store.removeQuestsAboveDms,
                },
                {
                    match: /\.APPLICATION_LIBRARY\)\},"library"\)/,
                    replace: "$&&&undefined",
                    predicate: () => settings.store.removeLibraryAboveDms,
                },
                {
                    match: /\.FAMILY_CENTER\)\},"family-center"\)/,
                    replace: "$&&&undefined",
                    predicate: () => settings.store.removeFamilyCenterAboveDms,
                },
            ],
        },
        {
            // Above DMs section, keyboard navigation
            find: ".hasLibraryApplication()&&!",
            replacement: [
                {
                    match: /\i\.\i\.APPLICATION_STORE,/,
                    replace: "/*$&*/",
                },
                {
                    match: /\i\.\i\.COLLECTIBLES_SHOP,/,
                    replace: "/*$&*/",
                },
            ],
            predicate: () => settings.store.removeShopAboveDms,
        },
        {
            // Channel list server boost progress bar
            find: "useGuildActionRow",
            replacement: {
                match: /(GUILD_NEW_MEMBER_ACTIONS_PROGRESS_BAR\)):\i(?:\.premiumProgressBarEnabled)?/,
                replace: "$1:null",
            },
            predicate: () => settings.store.removeServerBoostInfo,
        },
        {
            // Billing settings
            find: ".BILLING_SECTION,",
            replacement: {
                match: /(\.BILLING_SECTION.{0,50}buildLayout:\(\)=>\[).{0,15}?\]/,
                replace: "$1]",
            },
            predicate: () => settings.store.removeBillingSettings,
        },
        {
            // Gift button
            find: '"sticker"))',
            replacement: {
                match: /&&\i\.push\(\([^&]*?,"gift"\)\)/,
                replace: "",
            },
            predicate: () => settings.store.removeGiftButton,
        },
        {
            // Emoji list
            find: "#{intl::EMOJI_PICKER_EXPAND_EMOJI_SECTION}),size:",
            replacement: {
                match: /(\i)=!\i&&\(\i\|\|!\i&&\i\.\i\.isEmojiCategoryNitroLocked\(\{[^}]*\}\)\);/,
                replace: "$&$1||",
            },
            predicate: () => settings.store.removeUnavailableEmojiPicker,
        },
        {
            // Emoji category list
            find: "#{intl::EMOJI_CATEGORY_TOP_GUILD_EMOJI},{guildName:",
            replacement: {
                match: /(?<=(\i)\.unshift\((\i)\):)(?=\1\.push\(\2\))/,
                replace: "$2.isNitroLocked||",
            },
            predicate: () => settings.store.removeUnavailableEmojiPicker,
        },
    ],
});
