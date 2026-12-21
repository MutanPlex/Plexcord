/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2026 Vendicated and contributors
 * Copyright (c) 2026 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { plugin, t } from "@api/i18n";
import { Devs } from "@utils/constants";
import definePlugin from "@utils/types";

export default definePlugin({
    name: "FlattenCopyServerInfo",
    description: () => t(plugin.flattenCopyServerInfo.description),
    tags: ["utility", "servers"],
    authors: [Devs.thororen],
    patches: [
        {
            find: 'id:"copy-server-info"',
            replacement: {
                match: /(?<=\(0,(\i)\.jsxs\)\()\i\.\i(?=,\{id:"copy-server-info")/,
                replace: "$1.Fragment",
            },
        },
    ],
});
