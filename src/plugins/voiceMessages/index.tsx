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

import "./styles.css";

import { NavContextMenuPatchCallback } from "@api/ContextMenu";
import { plugin, t } from "@api/i18n";
import { definePluginSettings } from "@api/Settings";
import { Button } from "@components/Button";
import { Card } from "@components/Card";
import { Heading } from "@components/Heading";
import { ClockIcon, Microphone } from "@components/Icons";
import { Link } from "@components/Link";
import { Margins } from "@components/margins";
import { Paragraph } from "@components/Paragraph";
import { RenderModalProps } from "@plexcord/discord-types";
import { CloudUploadPlatform } from "@plexcord/discord-types/enums";
import { takeSilentFlag } from "@plugins/silentMessageToggle";
import { Devs, PcDevs } from "@utils/constants";
import { classNameFactory } from "@utils/css";
import { useAwaiter } from "@utils/react";
import definePlugin, { OptionType } from "@utils/types";
import { chooseFile } from "@utils/web";
import { CloudUploader, Constants, FluxDispatcher, lodash, Menu, MessageActions, Modal, openModal, PendingReplyStore, PermissionsBits, PermissionStore, RestAPI, showToast, SnowflakeUtils, useEffect, useState } from "@webpack/common";

import { VoiceRecorderDesktop } from "./components/DesktopRecorder";
import { VoicePreview } from "./components/VoicePreview";
import { VoiceRecorderWeb } from "./components/WebRecorder";

const VOICE_MESSAGE_FLAG = 1 << 13;
const DEFAULT_WAVEFORM = "AAAAAAAAAAAA";
const DEFAULT_DURATION = 1;
const WAVEFORM_MIN_BINS = 32;
const WAVEFORM_MAX_BINS = 256;
const WAVEFORM_BINS_PER_SECOND = 10;
const WAVEFORM_MAX_VALUE = 0xFF;

const EMPTY_META: AudioMetadata = {
    waveform: DEFAULT_WAVEFORM,
    duration: DEFAULT_DURATION,
};

export const cl = classNameFactory("pc-vmsg-");

export type VoiceRecorder = React.ComponentType<{
    setAudioBlob(blob: Blob): void;
    onRecordingChange(recording: boolean): void;
}>;

type AudioMetadata = {
    waveform: string,
    duration: number,
};

function generateWaveform(audioBuffer: AudioBuffer): string {
    const channelData = audioBuffer.getChannelData(0);
    const binCount = lodash.clamp(
        Math.floor(audioBuffer.duration * WAVEFORM_BINS_PER_SECOND),
        Math.min(WAVEFORM_MIN_BINS, channelData.length),
        WAVEFORM_MAX_BINS
    );

    const bins = new Uint8Array(binCount);
    const samplesPerBin = Math.floor(channelData.length / binCount);

    for (let binIdx = 0; binIdx < binCount; binIdx++) {
        let sum = 0;
        for (let sampleIdx = 0; sampleIdx < samplesPerBin; sampleIdx++) {
            const offset = binIdx * samplesPerBin + sampleIdx;
            sum += channelData[offset + sampleIdx] ** 2;
        }
        bins[binIdx] = Math.floor(Math.sqrt(sum / samplesPerBin) * WAVEFORM_MAX_VALUE);
    }

    const maxBin = Math.max(...bins);
    if (maxBin) {
        const easing = Math.min(1, 100 * (maxBin / WAVEFORM_MAX_VALUE) ** 3);
        const ratio = 1 + (WAVEFORM_MAX_VALUE / maxBin - 1) * easing;
        for (let i = 0; i < binCount; i++) {
            bins[i] = Math.min(WAVEFORM_MAX_VALUE, Math.floor(bins[i] * ratio));
        }
    }

    return window.btoa(String.fromCharCode(...bins));
}

function sendAudio(blob: Blob, meta: AudioMetadata, channelId: string) {
    const reply = PendingReplyStore.getPendingReply(channelId);
    const silentFlag = takeSilentFlag();
    if (reply) FluxDispatcher.dispatch({ type: "DELETE_PENDING_REPLY", channelId });

    const upload = new CloudUploader({
        file: new File([blob], "voice-message.ogg", { type: "audio/ogg; codecs=opus" }),
        isThumbnail: false,
        platform: CloudUploadPlatform.WEB,
    }, channelId);

    upload.on("complete", () => {
        RestAPI.post({
            url: Constants.Endpoints.MESSAGES(channelId),
            body: {
                flags: VOICE_MESSAGE_FLAG | silentFlag,
                channel_id: channelId,
                content: "",
                nonce: SnowflakeUtils.fromTimestamp(Date.now()),
                sticker_ids: [],
                type: 0,
                attachments: [{
                    id: "0",
                    filename: upload.filename,
                    uploaded_filename: upload.uploadedFilename,
                    waveform: meta.waveform,
                    duration_secs: meta.duration,
                }],
                message_reference: reply ? MessageActions.getSendMessageOptionsForReply(reply)?.messageReference : null,
            }
        });
    });
    upload.on("error", () => showToast({ text: t(plugin.voiceMessages.notification.failed.upload), variant: "critical" }));

    upload.upload();
}

function useObjectUrl() {
    const [url, setUrl] = useState<string>();
    const setWithFree = (blob: Blob) => {
        if (url) URL.revokeObjectURL(url);
        setUrl(URL.createObjectURL(blob));
    };

    return [url, setWithFree] as const;
}

const ctxMenuPatch: NavContextMenuPatchCallback = (children, props) => {
    if (props.channel.guild_id && !(PermissionStore.can(PermissionsBits.SEND_VOICE_MESSAGES, props.channel) && PermissionStore.can(PermissionsBits.SEND_MESSAGES, props.channel))) return;

    const hasNativeRecorder = children.some(c => c?.props?.id === "record_voice_message");

    children.push(
        <Menu.MenuItem
            id="pc-send-vmsg"
            iconLeft={Microphone}
            leadingAccessory={{
                type: "icon",
                icon: Microphone
            }}
            label={hasNativeRecorder ? t(plugin.voiceMessages.context.sendAudioFile) : t(plugin.voiceMessages.context.sendVoiceMessage)}
            action={() =>
                openModal(modalProps => <VoiceMessageModal modalProps={modalProps} channelId={props.channel.id} />, {
                    onCloseCallback: () => FluxDispatcher.dispatch({ type: "PLEXCORD_STOP_RECORDING" })
                })
            }
        />
    );
};
export interface VoiceMessageProps {
    src: string;
    waveform: string;
}
export let VoiceMessage: React.ComponentType<VoiceMessageProps> = () => null;

interface VoiceMessageModalProps {
    modalProps: RenderModalProps;
    channelId: string;
}

function VoiceMessageModal({ modalProps, channelId }: VoiceMessageModalProps) {
    const [isRecording, setRecording] = useState(false);
    const [blob, setBlob] = useState<Blob>();
    const [blobUrl, setBlobUrl] = useObjectUrl();

    const VoiceRecorder = IS_DISCORD_DESKTOP ? VoiceRecorderDesktop : VoiceRecorderWeb;

    const setAudioBlob = (file: Blob) => {
        setBlob(file);
        setBlobUrl(file);
    };

    const handleDrop: React.DragEventHandler = e => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (file) setAudioBlob(file);
    };

    useEffect(() => () => {
        if (blobUrl)
            URL.revokeObjectURL(blobUrl);
    }, [blobUrl]);

    const [meta, metaError] = useAwaiter(async () => {
        if (!blob) return EMPTY_META;

        const audioContext = new AudioContext();
        const audioBuffer = await audioContext.decodeAudioData(await blob.arrayBuffer());

        return {
            waveform: generateWaveform(audioBuffer),
            duration: audioBuffer.duration,
        };
    }, {
        deps: [blob],
        fallbackValue: EMPTY_META,
    });

    const isUnsupportedFormat = blob && (!blob.type.startsWith("audio/ogg") || blob.type.includes("codecs") && !blob.type.includes("opus"));

    return (
        <Modal
            {...modalProps}
            title={t(plugin.voiceMessages.modal.record)}
            actions={[{
                text: t(plugin.voiceMessages.modal.send),
                variant: "primary",
                onClick: () => {
                    sendAudio(blob!, meta ?? EMPTY_META, channelId);
                    modalProps.onClose();
                    showToast({ text: t(plugin.voiceMessages.modal.sending), icon: ClockIcon, iconColor: "var(--text-default)" });
                },
                disabled: !blob
            }]}
        >
            <div
                className={cl("buttons")}
                onDrop={handleDrop}
                onDragOver={e => e.preventDefault()}
            >
                <VoiceRecorder
                    setAudioBlob={setAudioBlob}
                    onRecordingChange={setRecording}
                />

                <Button
                    onClick={async () => {
                        const file = await chooseFile("audio/*");
                        if (file) setAudioBlob(file);
                    }}
                >
                    {t(plugin.voiceMessages.modal.upload)}
                </Button>
            </div>

            <Heading tag="h5" className={Margins.bottom8}>{t(plugin.voiceMessages.modal.preview)}</Heading>
            {metaError
                ? <Paragraph className={cl("error")}>{t(plugin.voiceMessages.modal.failed)} {metaError.message}</Paragraph>
                : (
                    <VoicePreview
                        src={blobUrl}
                        waveform={meta.waveform}
                        recording={isRecording}
                    />
                )}

            {isUnsupportedFormat && (
                <Card variant="warning" className={Margins.top16} defaultPadding>
                    <Paragraph>{t(plugin.voiceMessages.modal.oggOpus, { "type": blob.type })}</Paragraph>

                    <Paragraph className={Margins.top8}>
                        {t(plugin.voiceMessages.modal.fix, { link: <Link href="https://convertio.co/mp3-opus/">{t(plugin.voiceMessages.text.convertioWebConverter)}</Link> })}
                    </Paragraph>
                </Card>
            )}
        </Modal>
    );
}

export const settings = definePluginSettings({
    noiseSuppression: {
        label: () => t(plugin.voiceMessages.option.noiseSuppression.label),
        description: () => t(plugin.voiceMessages.option.noiseSuppression.description),
        type: OptionType.BOOLEAN,
        default: true,
    },
    echoCancellation: {
        label: () => t(plugin.voiceMessages.option.echoCancellation.label),
        description: () => t(plugin.voiceMessages.option.echoCancellation.description),
        type: OptionType.BOOLEAN,
        default: true,
    },
});

export default definePlugin({
    name: "VoiceMessages",
    description: () => t(plugin.voiceMessages.description),
    authors: [Devs.Ven, Devs.Vap, Devs.Nickyux, PcDevs.Z1xus],
    tags: ["voice", "chat", "media", "utility"],
    settings,

    patches: [
        {
            find: "#{intl::VOICE_MESSAGES_A11Y_LABEL}",
            replacement: {
                match: /(?<=\i=)(?=\i\.memo\(.{0,50}?=1,onVolumeChange:[^}]+?waveform:[^}]+?playbackCacheKey:)/,
                replace: "$self.VoiceMessage=",
            }
        }
    ],

    set VoiceMessage(value) {
        VoiceMessage = value;
    },

    contextMenus: {
        "channel-attach": ctxMenuPatch
    }
});
