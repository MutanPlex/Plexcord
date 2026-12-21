/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2025 Vendicated and contributors
 * Copyright (c) 2025 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { plugin, t } from "@api/i18n";
import { definePluginSettings, migratePluginSettings } from "@api/Settings";
import { Button } from "@components/Button";
import { Activity } from "@plexcord/discord-types";
import { Devs, PcDevs } from "@utils/constants";
import { getIntlMessage } from "@utils/index";
import definePlugin, { OptionType } from "@utils/types";
import { FluxDispatcher, PresenceStore, SettingsRouter, UserStore } from "@webpack/common";

const extraTimeslots = [3, 4, 5, 6, 7, 10, 15, 20, 25, 30];
const extraResolutions = [240, 360, 2160, 4320];
const extraFramerates = [45, 90, 120, 144, 165, 240];

function setExperimentOverride(experimentId: string, enabled: boolean) {
    FluxDispatcher.dispatch({
        type: "EXPERIMENT_OVERRIDE_BUCKET",
        experimentId,
        experimentBucket: enabled ? 1 : 0
    });
}

const settings = definePluginSettings({
    richPresenceTagging: {
        label: () => t(plugin.clipsEnhancements.option.richPresenceTagging.label),
        description: () => t(plugin.clipsEnhancements.option.richPresenceTagging.description),
        type: OptionType.SELECT,
        options: [
            { label: () => t(plugin.clipsEnhancements.option.richPresenceTagging.always), value: "always" },
            { label: () => t(plugin.clipsEnhancements.option.richPresenceTagging.only), value: "whenMatched", default: true },
            { label: () => t(plugin.clipsEnhancements.option.richPresenceTagging.never), value: "never" },
        ]
    },
    forceAutoClips: {
        label: () => t(plugin.clipsEnhancements.option.forceAutoClips.label),
        description: () => t(plugin.clipsEnhancements.option.forceAutoClips.description),
        type: OptionType.BOOLEAN,
        default: true,
        restartNeeded: true,
        onChange: value => setExperimentOverride("2026-09-autoclips", value)
    },
    forceAutoMontage: {
        label: () => t(plugin.clipsEnhancements.option.forceAutoMontage.label),
        description: () => t(plugin.clipsEnhancements.option.forceAutoMontage.description),
        type: OptionType.BOOLEAN,
        default: false,
        restartNeeded: true,
        onChange: value => setExperimentOverride("2026-08-automontage", value)
    },
    forceDistributedClips: {
        label: () => t(plugin.clipsEnhancements.option.forceDistributedClips.label),
        description: () => t(plugin.clipsEnhancements.option.forceDistributedClips.description),
        type: OptionType.BOOLEAN,
        default: false,
        restartNeeded: true,
        onChange: value => setExperimentOverride("2026-05-distributed-clips", value)
    },
    forceMediaComments: {
        label: () => t(plugin.clipsEnhancements.option.forceMediaComments.label),
        description: () => t(plugin.clipsEnhancements.option.forceMediaComments.description),
        type: OptionType.BOOLEAN,
        default: false,
        restartNeeded: true,
        onChange: value => setExperimentOverride("2026-05-clips-media-comments", value)
    },
    removeWatermark: {
        label: () => t(plugin.clipsEnhancements.option.removeWatermark.label),
        description: () => t(plugin.clipsEnhancements.option.removeWatermark.description),
        type: OptionType.BOOLEAN,
        default: true
    },
    clipsLink: {
        label: () => t(plugin.clipsEnhancements.option.clipsLink.label),
        type: OptionType.COMPONENT,
        description: "",
        component: () => {
            return (
                <>
                    <Button
                        onClick={() => {
                            SettingsRouter.openUserSettings("clips_panel");
                        }}
                    >
                        {t(plugin.clipsEnhancements.option.clipsLink.link)}
                    </Button>
                </>
            );
        }
    },
});

migratePluginSettings("ClipsEnhancements", "TimelessClips");
export default definePlugin({
    name: "ClipsEnhancements",
    description: () => t(plugin.clipsEnhancements.description),
    authors: [Devs.niko, PcDevs.Miguelki],
    tags: ["media", "activity"],

    settings,
    patches: [
        {
            find: "#{intl::CLIPS_UNKNOWN_SOURCE}",
            replacement: {
                match: /(applicationName:)(.{0,50})(,applicationId:)(\i)/,
                replace: "$1$2$3$self.getApplicationId($2)??$4"
            }
        },
        {
            find: ".SECONDS_30,label:",
            replacement: [
                {
                    match: /\[\{.{0,25}\i.\i.SECONDS_30.{0,500}\}\]/,
                    replace: " $self.patchTimeslots($&)"
                },
                {
                    match: /\[\{.{0,25}\i.\i.RESOLUTION_480.{0,600}\}\]/,
                    replace: " $self.patchResolutions($&)"
                },
                {
                    match: /\[\{.{0,25}\i.\i.FPS_30.{0,500}\}\]/,
                    replace: " $self.patchFramerates($&)"
                }
            ]
        },
        {
            find: "Failed to load the clip share watermark",
            predicate: () => settings.store.removeWatermark,
            replacement: {
                match: /\i&&!\i&&\i\.type===\i\.\i\.CLIP\)(?=.{0,50}"Failed to load the clip share watermark; aborting export")/,
                replace: "false&&$&"
            }
        },
    ],

    start() {
        setExperimentOverride("2026-09-autoclips", settings.store.forceAutoClips);
        setExperimentOverride("2026-08-automontage", settings.store.forceAutoMontage);
        setExperimentOverride("2026-05-distributed-clips", settings.store.forceDistributedClips);
        setExperimentOverride("2026-05-clips-media-comments", settings.store.forceMediaComments);
    },

    stop() {
        setExperimentOverride("2026-09-autoclips", false);
        setExperimentOverride("2026-08-automontage", false);
        setExperimentOverride("2026-05-distributed-clips", false);
        setExperimentOverride("2026-05-clips-media-comments", false);
    },

    patchTimeslots(timeslots: { id: string; value: number; label: string; }[]) {
        const newTimeslots = [...timeslots];

        extraTimeslots.forEach(timeslot => newTimeslots.push({
            id: `${timeslot}min`,
            value: timeslot * 60000,
            label: getIntlMessage("CLIPS_LENGTH_MINUTES", {
                count: timeslot
            })
        }));

        return newTimeslots.sort((a, b) => a.value - b.value);
    },

    patchResolutions(resolutions: { id: string; value: number; label: string; }[]) {
        const newResolutions = [...resolutions];

        extraResolutions.forEach(resolution => newResolutions.push({
            id: `${resolution}p`,
            value: resolution,
            label: getIntlMessage("SCREENSHARE_RESOLUTION_ABBREVIATED", {
                resolution
            })
        }));

        return newResolutions.sort((a, b) => (a.value || Infinity) - (b.value || Infinity));
    },

    patchFramerates(framerates: { id: string; value: number; label: string; }[]) {
        const newFramerates = [...framerates];

        // Lower framerates than 15FPS have adverse affects on compression, 3 minute clips at 10FPS skyrocket the filesize to 200mb!!
        extraFramerates.forEach(framerate => newFramerates.push({
            id: `${framerate}fps`,
            value: framerate,
            label: getIntlMessage("SCREENSHARE_FPS_ABBREVIATED", {
                fps: framerate
            })
        }));

        return newFramerates.sort((a, b) => a.value - b.value);
    },

    getApplicationId(activityName: string) {
        if (settings.store.richPresenceTagging === "never") return null;

        const activities: Activity[] = PresenceStore.getActivities(UserStore.getCurrentUser().id);
        const validActivities = activities.filter(activity => activity.type === 0 && activity.application_id !== null);

        const splitName = activityName.split(" ");

        // Try to match activity by it's start and end
        const matchedActivities = validActivities.filter(activity => activity.name.endsWith(splitName.at(-1)!) || activity.name.startsWith(splitName.at(0)!));

        if (matchedActivities.length > 0) {
            return matchedActivities[0].application_id;
        }

        if (settings.store.richPresenceTagging !== "whenMatched") {
            return validActivities[0]?.application_id ?? null;
        }

        return null;
    },
});
