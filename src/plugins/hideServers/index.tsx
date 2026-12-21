/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2024 Vendicated and contributors
 * Copyright (c) 2025 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// additional thanks to mwittrien/DevilBro and nexpid for their server hiding plugins, which served as inspiration

import { findGroupChildrenByChildId, NavContextMenuPatchCallback } from "@api/ContextMenu";
import { plugin, t } from "@api/i18n";
import { addServerListElement, removeServerListElement, ServerListRenderPosition } from "@api/ServerList";
import { Guild } from "@plexcord/discord-types";
import { PcDevs } from "@utils/constants";
import definePlugin from "@utils/types";
import { Menu, React, SelectedGuildStore, SortedGuildStore, useStateFromStores } from "@webpack/common";

import hiddenServersButton from "./components/HiddenServersButton";
import { HiddenServersStore } from "./HiddenServersStore";
import settings from "./settings";

type guildsNode = {
    type: "guild" | "folder";
    id: number | string;
    children: guildsNode[];
};

type qsResult = {
    type: "GUILD" | string;
    record?: {
        id?: string;
        guild_id?: string;
    };
};

const Patch: NavContextMenuPatchCallback = (
    children,
    { guild }: { guild: Guild; }
) => {
    const group = findGroupChildrenByChildId("privacy", children);

    if (!group) return;

    const isHidden = HiddenServersStore.hiddenGuilds.has(guild.id.toString());

    group.push(
        <Menu.MenuItem
            id="pc-hide-server"
            label={isHidden ? t(plugin.hideServers.context.unhide) : t(plugin.hideServers.context.hide)}
            action={() => {
                if (isHidden) {
                    HiddenServersStore.removeHiddenGuild(guild.id);
                } else {
                    HiddenServersStore.addHiddenGuild(guild.id);
                }
            }}
        />
    );
};

export function addIndicator() {
    addServerListElement(ServerListRenderPosition.Below, hiddenServersButton);
}

export function removeIndicator() {
    removeServerListElement(ServerListRenderPosition.Below, hiddenServersButton);
}

export default definePlugin({
    name: "HideServers",
    description: () => t(plugin.hideServers.description),
    authors: [PcDevs.bep, PcDevs.Panniku, PcDevs.MutanPlex],
    tags: ["servers", "privacy", "organisation", "utility"],
    dependencies: ["ServerListAPI"],

    contextMenus: {
        "guild-header-popout": Patch,
        "guild-context": (menuItems, props: any) => {
            if ("guild" in props) {
                Patch(menuItems, props);
            }

            if ("folderId" in props) {
                const { folderId } = props;
                const folder = SortedGuildStore.getGuildFolderById(folderId);
                const { guildIds } = folder;
                const isHidden = guildIds.every(id => HiddenServersStore.hiddenGuilds.has(id));

                menuItems.push(
                    <Menu.MenuItem
                        id="pc-hide-folder"
                        label={isHidden ? t(plugin.hideServers.context.folder.unhide) : t(plugin.hideServers.context.folder.hide)}
                        action={() => {
                            if (isHidden) {
                                HiddenServersStore.removeHiddenFolder(folderId, guildIds);
                            } else {
                                HiddenServersStore.addHiddenFolder(folderId, guildIds);
                            }
                        }}
                    />
                );
            }
        },
    },

    patches: [
        {
            find: '("guildsnav")',
            replacement: [
                {
                    match: /(\i)(\.map\(.{0,30}\}\),\i)/,
                    replace: "$self.useFilteredGuilds($1)$2"
                },
                {
                    match: /let.{0,10}{disableAppDownload:\i=\i\.isPlatformEmbedded/,
                    replace: "$self.useStore();$&",
                },
                {
                    match: /(?<=getNode\((\i)\);if\(\i\?\.parentId==null\)break;\i=this\.nodeRefs\[)(?=\i\.parentId\])/,
                    replace: "$1="
                }
            ]
        },
        {
            find: "#{intl::MfbDzS::raw}",
            replacement: {
                match: /(?<=renderResults\(\){.{0,100})let{query/,
                replace: "this.props.results = $self.filteredGuildResults(this.props.results);$&",
            },
        },
    ],
    settings,
    useStore: () => { useStateFromStores([HiddenServersStore], () => HiddenServersStore.hiddenGuilds, undefined, (old, newer) => old.size === newer.size); },

    async start() {
        if (settings.store.showIndicator) {
            addIndicator();
        }
        await HiddenServersStore.load();
    },

    async stop() {
        removeIndicator();
        HiddenServersStore.unload();
    },

    useFilteredGuilds(guilds: guildsNode[]): guildsNode[] {
        const hiddenGuilds = useStateFromStores(
            [HiddenServersStore],
            () => HiddenServersStore.hiddenGuilds,
            undefined,
            (old, newer) => old.size === newer.size
        );

        if (!(hiddenGuilds instanceof Set)) return guilds;

        const selectedGuildId = SelectedGuildStore.getGuildId()?.toString();

        return guilds.flatMap(guild => {
            if (guild.type === "guild" && hiddenGuilds.has(guild.id.toString()) && guild.id.toString() !== selectedGuildId) {
                return [];
            }

            if (guild.type === "folder" && hiddenGuilds.has("folder-" + guild.id.toString())) {
                return [];
            }

            const newChildren = guild.children.filter(
                child =>
                    child.id.toString() === selectedGuildId ||
                    (!hiddenGuilds.has(child.id.toString()) &&
                        !(child.type === "folder" && hiddenGuilds.has("folder-" + child.id.toString())))
            );

            // keep the original node when nothing was filtered out, so React can bail out of re-renders
            if (newChildren.length === guild.children.length) return [guild];

            return [{ ...guild, children: newChildren }];
        });
    },

    filteredGuildResults(results: qsResult[]): qsResult[] {
        const { hiddenGuilds } = HiddenServersStore;
        return results.filter(result => {
            if (result?.record?.guild_id && hiddenGuilds.has(result.record.guild_id)) {
                return false;
            }
            if (result.type === "GUILD" && result.record?.id && hiddenGuilds.has(result.record.id)) {
                return false;
            }
            return true;
        });
    },
});
