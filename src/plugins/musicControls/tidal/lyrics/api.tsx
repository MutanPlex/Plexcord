/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2024 Vendicated and contributors
 * Copyright (c) 2025 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { fetchLyrica } from "@plugins/musicControls/spotify/lyrics/providers/lyricaAPI";
import { Track } from "@plugins/musicControls/tidal/TidalStore";

import { EnhancedLyric } from "./types";

export async function getLyrics(track: Track | null, retries = 3): Promise<EnhancedLyric[] | null> {
    if (!track?.name || !track?.artist) return null;

    try {
        const lyrics = await fetchLyrica(track.artist, track.name);
        return lyrics?.map(({ time, text }) => ({ time, text: text ?? "" })) ?? null;
    } catch (err) {
        if (retries > 1) return getLyrics(track, retries - 1);
        console.error("Error fetching lyrics:", err);
        return null;
    }
}
